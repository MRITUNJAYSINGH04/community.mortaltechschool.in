import "server-only";
import { query } from "./db.ts";
import { instagramComments, instagramPosts, privateReply, publicReply, SocialError, type Comment } from "./social-api.ts";
import { openAccounts, setProblem, type OpenAccount } from "./social.ts";

export type Button = { label: string; url: string };
/** Empty `accounts` means every Instagram account, empty `posts` every post, and empty `words` any comment. */
export type Rule = { id: string; name: string; accounts: string[]; posts: string[]; words: string[]; replies: string[]; message: string; buttons: Button[]; active: boolean };
export type RuleInput = Omit<Rule, "id" | "active"> & { id: string | null };

export const listRules = () => query<Rule & { sent: number; waiting: number; failed: number }>(
  `select r.id, r.name, r.accounts, r.posts, r.words, r.replies, r.message, r.buttons, r.active, count(j.comment_id) filter (where j.status = 'sent')::int as sent, count(j.comment_id) filter (where j.status = 'waiting')::int as waiting, count(j.comment_id) filter (where j.status = 'failed')::int as failed
   from dm_rules r left join dm_jobs j on j.rule_id = r.id group by r.id order by r.created_at desc`);
export const saveRule = async (r: RuleInput) => {
  const values = [r.name, JSON.stringify(r.accounts), JSON.stringify(r.posts), JSON.stringify(r.words), JSON.stringify(r.replies), r.message, JSON.stringify(r.buttons)];
  return (await query<{ id: string }>(r.id
    ? "update dm_rules set name=$1, accounts=$2::jsonb, posts=$3::jsonb, words=$4::jsonb, replies=$5::jsonb, message=$6, buttons=$7::jsonb where id = $8 returning id"
    : "insert into dm_rules (name, accounts, posts, words, replies, message, buttons, active) values ($1,$2::jsonb,$3::jsonb,$4::jsonb,$5::jsonb,$6,$7::jsonb,true) returning id", r.id ? [...values, r.id] : values))[0]?.id ?? null;
};
/** Turning a rule on starts from now, so it never messages people about comments from before. */
export const setRule = async (id: string, active: boolean) => (await query("update dm_rules set active = $2, since = case when $2 and not active then now() else since end where id = $1 returning id", [id, active])).length > 0;
export const removeRule = async (id: string) => (await query("delete from dm_rules where id = $1 returning id", [id])).length > 0;

export type Sent = { comment_id: string; person: string; body: string; reply: string; status: "waiting" | "sent" | "failed"; problem: string; at: Date; account: string; rule: string | null };
export const listSent = () => query<Sent>("select j.comment_id, j.person, j.body, j.reply, j.status, j.problem, coalesce(j.sent_at, j.created_at) as at, a.name as account, r.name as rule from dm_jobs j join social_accounts a on a.id = j.account_id left join dm_rules r on r.id = j.rule_id order by j.created_at desc limit 100");

const plain = (text: string) => text.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim();
/** "link" matches "Link please!" but not "linking", so short words don't fire by accident. Emoji are compared as typed. */
export const matches = (words: string[], text: string) => words.length === 0 || words.some((word) => { const w = plain(word); return w ? ` ${plain(text)} `.includes(` ${w} `) : text.includes(word.trim()); });

type Live = Rule & { since: Date };
const liveRules = () => query<Live>("select id, name, accounts, posts, words, replies, message, buttons, active, since from dm_rules where active order by jsonb_array_length(posts) = 0, jsonb_array_length(words) = 0, created_at");

/** Lines up a message if a rule fits this comment. The first rule that fits wins, and one about certain posts or words goes before a general one. */
async function consider(a: Pick<OpenAccount, "id" | "external_id" | "handle">, c: Comment, rules: Live[]): Promise<boolean> {
  if (c.from === a.external_id || (c.username && c.username === a.handle)) return false; // our own reply
  if (Date.now() - c.at.getTime() > 6.5 * 86_400_000) return false;
  const rule = rules.find((r) => (!r.accounts.length || r.accounts.includes(a.id)) && (!r.posts.length || r.posts.includes(c.media)) && c.at >= new Date(r.since) && matches(r.words, c.text));
  if (!rule) return false;
  // Someone who comments five times on one post still gets one message.
  const rows = await query(
    `insert into dm_jobs (comment_id, rule_id, account_id, media_id, person, body) select $1,$2,$3,$4,$5,$6
     where $5 = '' or not exists (select 1 from dm_jobs where rule_id = $2 and media_id = $4 and person = $5 and account_id = $3) on conflict do nothing returning 1`,
    [c.id, rule.id, a.id, c.media, c.username || c.from, c.text.slice(0, 500)]);
  return rows.length > 0;
}

/** A comment Instagram told us about. */
export async function onComment(externalId: string, c: Comment) {
  const [account] = await query<{ id: string; external_id: string; handle: string }>("select id, external_id, handle from social_accounts where platform = 'instagram' and external_id = $1", [externalId]);
  if (account) await consider(account, c, await liveRules());
}

/** Looks at the newest comments ourselves, at most every two minutes. This works without any special permission from Meta. */
export async function findComments() {
  const rules = await liveRules();
  if (!rules.length) return; // don't use up the turn, so a rule switched on a second later is looked at right away
  const [turn] = await query("insert into admin_state (key) values ('dm_look') on conflict (key) do update set at = now() where admin_state.at < now() - interval '110 seconds' returning key");
  if (!turn) return;
  for (const a of await openAccounts()) {
    const mine = rules.filter((r) => !r.accounts.length || r.accounts.includes(a.id));
    if (a.platform !== "instagram" || a.problem || !mine.length) continue;
    try {
      const posts = new Set(mine.flatMap((r) => r.posts));
      if (mine.some((r) => !r.posts.length)) for (const p of await instagramPosts(a, 8)) posts.add(p.id);
      for (const post of [...posts].slice(0, 20))
        for (const c of await instagramComments(a, post).catch((error: SocialError) => { if (error.account) throw error; return []; })) await consider(a, c, mine);
    } catch (error) {
      if (error instanceof SocialError && error.account) await setProblem(a.id, "Connect this account again.");
      else console.error("Instagram comments couldn't be read:", (error as Error).message);
    }
  }
}

const HOURLY = 200; // Instagram allows 750 private replies an hour. Staying well below keeps an account out of trouble.
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

/** Sends what is waiting, a few at a time for each account. */
export async function sendMessages() {
  const jobs = await query<{ comment_id: string; account_id: string; person: string; replied: boolean; tries: number; message: string | null; buttons: Button[]; replies: string[] }>(
    `with due as (select j.comment_id from dm_jobs j where j.status = 'waiting' and j.next_at <= now() and (select count(*) from dm_jobs s where s.account_id = j.account_id and s.sent_at > now() - interval '1 hour') < ${HOURLY} order by j.next_at limit 20 for update skip locked),
       mine as (update dm_jobs j set next_at = now() + interval '5 minutes', tries = tries + 1 from due where j.comment_id = due.comment_id returning j.comment_id, j.account_id, j.person, j.rule_id, j.replied, j.tries)
     select m.*, r.message, coalesce(r.buttons, '[]') as buttons, coalesce(r.replies, '[]') as replies from mine m left join dm_rules r on r.id = m.rule_id`);
  const accounts = new Map((jobs.length ? await openAccounts([...new Set(jobs.map((j) => j.account_id))]) : []).map((a) => [a.id, a]));
  for (const job of jobs) {
    const a = accounts.get(job.account_id)!, fill = (text: string) => text.replaceAll("{name}", job.person ? `@${job.person}` : "there").replace(/@there\b/, "there");
    if (!job.message) { await query("update dm_jobs set status = 'failed', problem = 'The rule was deleted.' where comment_id = $1", [job.comment_id]); continue; }
    const text = fill(job.message);
    try {
      await privateReply(a, job.comment_id, text, job.buttons);
      await query("update dm_jobs set status = 'sent', sent_at = now(), reply = $2, problem = '' where comment_id = $1", [job.comment_id, text]);
      const answer = pick(job.replies);
      if (answer && !job.replied) await publicReply(a, job.comment_id, fill(answer)).then(() => query("update dm_jobs set replied = true where comment_id = $1", [job.comment_id]), (error: Error) => query("update dm_jobs set problem = $2 where comment_id = $1", [job.comment_id, `The message went out, but the public reply didn't: ${error.message}`.slice(0, 300)]));
    } catch (error) {
      const known = error instanceof SocialError, again = known && error.again && job.tries < 5;
      if (known && error.account) await setProblem(a.id, "Connect this account again.");
      await query("update dm_jobs set status = $2, problem = $3, next_at = now() + make_interval(mins => $4::int) where comment_id = $1", [job.comment_id, again ? "waiting" : "failed", known ? error.message : "Something went wrong on our side.", 3 ** job.tries]);
      if (!known) console.error("Auto DM:", error);
    }
  }
  return jobs.length;
}
