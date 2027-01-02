/* Instagram auto DMs: finds people who commented or wrote, decides what each should get, sends it, and then the follow-ups. lib/worker.ts runs it. */
import "server-only";
import { createHash } from "node:crypto";
import { query } from "./db.ts";
import { ASKS, EMAIL_AGAIN, emailIn, matches, type FollowUp, type Scope, type Texts, type Trigger } from "./dm-text.ts";
import { SITE } from "./site-url.ts";
import { directMessage, instagramComments, instagramCounts, instagramLive, instagramMessages, instagramPerson, instagramPosts, publicReply, SocialError, type Comment, type DmButton, type InstagramPost, type Message } from "./social-api.ts";
import { openAccounts, setProblem, type OpenAccount } from "./social.ts";
import { saveLead } from "./store.ts";

export type Button = { label: string; url: string };
/** Empty `accounts` means every Instagram account, and empty `words` any text. `posts` only counts when `scope` is "chosen". */
export type Rule = {
  id: string; name: string; trigger: Trigger; scope: Scope; accounts: string[]; posts: string[]; cover: string; words: string[]; replies: string[];
  message: string; buttons: Button[]; ask_follow: boolean; ask_email: boolean; texts: Texts; followups: FollowUp[]; active: boolean;
};
export type RuleInput = Omit<Rule, "id" | "active"> & { id: string | null };
const RULE = "r.id, r.name, r.trigger, r.scope, r.accounts, r.posts, r.cover, r.words, r.replies, r.message, r.buttons, r.ask_follow, r.ask_email, r.texts, r.followups, r.active";

export type RuleRow = Rule & { runs: number; clicks: number; followers: number; emails: number; waiting: number; failed: number; created_at: Date };
export const listRules = () => query<RuleRow>(
  `select ${RULE}, r.created_at, count(j.comment_id)::int as runs, coalesce(sum(c.n), 0)::int as clicks, count(j.followed_at)::int as followers, count(j.email_at)::int as emails,
     count(j.comment_id) filter (where j.status = 'waiting')::int as waiting, count(j.comment_id) filter (where j.status = 'failed')::int as failed
   from dm_rules r left join dm_jobs j on j.rule_id = r.id left join (select comment_id, count(*) as n from dm_clicks group by 1) c on c.comment_id = j.comment_id group by r.id order by r.created_at desc`);
export const saveRule = async (r: RuleInput) => {
  const values = [r.name, r.trigger, r.scope, JSON.stringify(r.accounts), JSON.stringify(r.scope === "chosen" ? r.posts : []), r.scope === "chosen" ? r.cover : "", JSON.stringify(r.words), JSON.stringify(r.replies), r.message, JSON.stringify(r.buttons), r.ask_follow, r.ask_email, JSON.stringify(r.texts), JSON.stringify(r.followups)];
  return (await query<{ id: string }>(r.id
    // Choosing "next post" again starts looking from now.
    ? `update dm_rules set name=$1, trigger=$2, found = case when $3 = 'next' and scope <> 'next' then '{}' else found end, since = case when ($3 = 'next' and scope <> 'next') or trigger <> $2 then now() else since end, scope=$3,
         accounts=$4::jsonb, posts=$5::jsonb, cover = case when $3 = 'next' and scope = 'next' then cover else $6 end, words=$7::jsonb, replies=$8::jsonb, message=$9, buttons=$10::jsonb, ask_follow=$11, ask_email=$12, texts=$13::jsonb, followups=$14::jsonb where id = $15 returning id`
    : "insert into dm_rules (name, trigger, scope, accounts, posts, cover, words, replies, message, buttons, ask_follow, ask_email, texts, followups, active) values ($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7::jsonb,$8::jsonb,$9,$10::jsonb,$11,$12,$13::jsonb,$14::jsonb,true) returning id", r.id ? [...values, r.id] : values))[0]?.id ?? null;
};
const OFF = "The auto DM was turned off.", RECONNECT = "Connect this account again.";
/** Turning a rule on starts from now, so it never messages people about comments from before. Turning it off also stops what was about to go out. */
export const setRule = async (id: string, active: boolean) => {
  const known = await query("update dm_rules set active = $2, since = case when $2 and not active then now() else since end where id = $1 returning id", [id, active]);
  if (!active) await query("update dm_jobs set status = 'failed', problem = $2 where rule_id = $1 and status = 'waiting'", [id, OFF]);
  return known.length > 0;
};
export const removeRule = async (id: string) => (await query("delete from dm_rules where id = $1 returning id", [id])).length > 0;

export type Sent = { comment_id: string; kind: Trigger; person: string; body: string; status: "waiting" | "asked" | "sent" | "failed"; stage: string; problem: string; at: Date; account: string; rule: string | null; more: { sent: number; next: string | null; problem: string } };
export const listSent = () => query<Sent>("select j.comment_id, j.kind, j.person, j.body, j.status, j.stage, j.problem, coalesce(j.sent_at, j.created_at) as at, a.handle as account, r.name as rule, (select jsonb_build_object('sent', count(*) filter (where f.status = 'sent'), 'next', min(f.due_at) filter (where f.status = 'waiting'), 'problem', coalesce(max(f.problem) filter (where f.status in ('failed', 'skipped')), '')) from dm_followups f where f.comment_id = j.comment_id) as more from dm_jobs j join social_accounts a on a.id = j.account_id left join dm_rules r on r.id = j.rule_id order by j.created_at desc limit 100");
export type Collected = { id: string; email: string; person: string; account: string; rule: string | null; at: Date };
export const listEmails = () => query<Collected>("select j.comment_id as id, j.email, j.person, a.handle as account, r.name as rule, j.email_at as at from dm_jobs j join social_accounts a on a.id = j.account_id left join dm_rules r on r.id = j.rule_id where j.email_at is not null order by j.email_at desc limit 1000");

/** The last 30 days and the 30 before them, oldest first. */
export type DmDay = { day: string; messages: number; emails: number; followers: number; clicks: number };
export const dmBoard = () => query<DmDay>(
  `with d as (select d::date as day from generate_series(((now() at time zone 'Asia/Kolkata')::date - 59)::timestamp, (now() at time zone 'Asia/Kolkata')::date::timestamp, interval '1 day') d),
     j as (select messages, (sent_at at time zone 'Asia/Kolkata')::date as sent, (email_at at time zone 'Asia/Kolkata')::date as mailed, (followed_at at time zone 'Asia/Kolkata')::date as joined from dm_jobs where created_at > now() - interval '68 days')
   select d.day::text as day, (coalesce((select sum(messages) from j where sent = d.day), 0) + (select count(*) from dm_followups f where (f.sent_at at time zone 'Asia/Kolkata')::date = d.day))::int as messages, (select count(*) from j where mailed = d.day)::int as emails, (select count(*) from j where joined = d.day)::int as followers,
     (select count(*) from dm_clicks c where (c.at at time zone 'Asia/Kolkata')::date = d.day)::int as clicks from d order by d.day`);

/** Says where a button goes, and counts the tap if a person made it. Buttons 0 to 2 are in the main message, 3 to 5 in the first follow-up, and so on. */
export async function countClick(code: string, button: number, person: boolean): Promise<string | null> {
  const [job] = await query<{ comment_id: string; buttons: Button[] | null; followups: FollowUp[] | null }>("select j.comment_id, r.buttons, r.followups from dm_jobs j left join dm_rules r on r.id = j.rule_id where j.code = $1", [code]);
  const url = (button < 3 ? job?.buttons : job?.followups?.[Math.floor(button / 3) - 1]?.buttons)?.[button % 3]?.url;
  if (!url) return null;
  if (person) await query("insert into dm_clicks (comment_id, button) values ($1, $2)", [job!.comment_id, button]);
  return url;
}

/* ---------- Noticing people ---------- */

type Live = Rule & { since: Date; found: Record<string, string> };
/** The first rule that fits wins. One about certain posts goes before a general one, and one with words before one without. */
const liveRules = () => query<Live>(`select ${RULE}, r.since, r.found from dm_rules r where r.active order by array_position(array['chosen','next','all'], r.scope), jsonb_array_length(r.words) = 0, r.created_at`);
const isFor = (a: Pick<OpenAccount, "id">) => (r: Live) => !r.accounts.length || r.accounts.includes(a.id);
type Who = Pick<OpenAccount, "id" | "external_id" | "handle">;
type Event = { id: string; kind: Trigger; media: string; from: string; username: string; text: string; at: Date };

/** Lines up a message if a rule fits. Someone who comments five times on one post, or writes the same word five times in a day, still gets one. Someone who got none because the rule was off can ask again. */
async function consider(a: Who, e: Event, rules: Live[]): Promise<boolean> {
  if (e.from === a.external_id || (e.username && e.username === a.handle)) return false; // our own reply
  if (Date.now() - e.at.getTime() > 6.5 * 86_400_000) return false;
  const rule = rules.find((r) => r.trigger === e.kind && isFor(a)(r) && (r.scope === "all" || (r.scope === "chosen" ? r.posts.includes(e.media) : r.found[a.id] === e.media)) && e.at.getTime() >= new Date(r.since).getTime() - 999 && matches(r.words, e.text));
  if (!rule) return false;
  const again = e.kind === "comment" || e.kind === "live" ? "media_id = $4" : "created_at > now() - interval '1 day'";
  return (await query(
    `insert into dm_jobs (comment_id, rule_id, account_id, media_id, person, person_id, body, kind, heard_at) select $1,$2,$3,$4::text,$5::text,$6::text,$7,$8,$9::timestamptz
     where ($5 = '' and $6 = '') or not exists (select 1 from dm_jobs where rule_id = $2 and account_id = $3 and problem <> $10 and ${again} and (($5 <> '' and person = $5) or ($6 <> '' and person_id = $6))) on conflict do nothing returning 1`,
    [e.id, rule.id, a.id, e.media, e.username, e.from, e.text.slice(0, 500), e.kind, e.kind === "comment" || e.kind === "live" ? null : e.at, OFF])).length > 0;
}

/** Fixes each "next post" rule to the first post that came after it was switched on. */
async function findNext(a: OpenAccount, rules: Live[], posts: InstagramPost[]) {
  for (const r of rules.filter((r) => r.scope === "next" && !r.found[a.id])) {
    const first = posts.filter((p) => Date.parse(p.at) >= new Date(r.since).getTime()).sort((x, y) => x.at.localeCompare(y.at))[0];
    if (!first) continue;
    r.found[a.id] = first.id;
    await query("update dm_rules set found = found || jsonb_build_object($2::text, $3::text), cover = case when cover = '' then $4 else cover end where id = $1", [r.id, a.id, first.id, first.picture.slice(0, 2000)]);
  }
}
const needsPosts = (a: OpenAccount, rules: Live[]) => rules.some((r) => r.trigger === "comment" && (r.scope === "all" || (r.scope === "next" && !r.found[a.id])));

const accountBy = (externalId: string) => query<Who>("select id, external_id, handle from social_accounts where platform = 'instagram' and external_id = $1", [externalId]).then((rows) => rows[0]);

/** A comment Instagram told us about. */
export async function onComment(externalId: string, c: Comment, kind: "comment" | "live" = "comment") {
  const account = await accountBy(externalId);
  if (!account) return;
  const rules = (await liveRules()).filter(isFor(account));
  if (kind === "comment" && rules.some((r) => r.scope === "next" && !r.found[account.id])) {
    const [open] = await openAccounts([account.id]);
    if (open) await findNext(open, rules, await instagramPosts(open, 8).catch(() => []));
  }
  await consider(account, { ...c, kind }, rules);
}

/**
 * Something written to an account. If we are waiting for this person's answer, it is that. Otherwise a rule may fit.
 * The same message can reach us twice, from Instagram's call and from our own look, and the two may name it differently, so the person, the words and the time count too.
 */
async function hear(a: Who, m: Message, rules: Live[]) {
  if (m.from === a.external_id) return;
  const mark = createHash("sha256").update(m.text.trim()).digest("base64url").slice(0, 16);
  const fresh = await query(
    `insert into dm_heard (id, account_id, person, mark, at) select $1::text, $2::uuid, $3::text, $4::text, $5::timestamptz
     where not exists (select 1 from dm_heard where account_id = $2::uuid and person = $3::text and mark = $4::text and at between $5::timestamptz - interval '3 seconds' and $5::timestamptz + interval '3 seconds') on conflict do nothing returning 1`, [m.id, a.id, m.from, mark, m.at]);
  if (!fresh.length) return;
  // Instagram's 24 hours start again with every message they write.
  await query("update dm_jobs set heard_at = greatest(heard_at, $3::timestamptz) where account_id = $1 and person_id = $2 and created_at > now() - interval '8 days'", [a.id, m.from, m.at]);
  const email = emailIn(m.text);
  const [answered] = await query<{ saved: boolean; rule: string | null }>(
    `update dm_jobs set status = 'waiting', next_at = now(), tries = 0, asks = asks + 1, person = case when person = '' then $4::text else person end,
       email = case when stage = 'email' then $3::text else email end, email_at = case when stage = 'email' and $3::text <> '' then now() else email_at end, stage = case when stage = 'email' and $3::text = '' then 'again' else 'check' end
     where status = 'asked' and comment_id = (select comment_id from dm_jobs where account_id = $1 and person_id = $2 and status = 'asked' order by sent_at desc nulls first limit 1)
     returning $3::text <> '' and email = $3::text as saved, (select name from dm_rules r where r.id = rule_id) as rule`, [a.id, m.from, email, m.username]);
  if (answered) {
    if (answered.saved) await saveLead(email, `Instagram: ${answered.rule ?? "auto DM"}`.slice(0, 120));
  } else if (m.kind !== "other") await consider(a, { id: m.id, kind: m.kind, media: "", from: m.from, username: m.username, text: m.text, at: m.at }, rules);
}

/** A message Instagram told us about. */
export async function onMessage(externalId: string, m: Message) {
  const account = await accountBy(externalId);
  if (account) await hear(account, m, await liveRules());
}

const turn = async (key: string, seconds: number) => (await query("insert into admin_state (key) values ($1) on conflict (key) do update set at = now() where admin_state.at < now() - make_interval(secs => $2::int) returning key", [key, seconds])).length > 0;
/** The account's key has stopped working. What is waiting for it stays waiting, and goes out once it is connected again. */
const lost = async (a: OpenAccount) => { a.problem = RECONNECT; await setProblem(a.id, RECONNECT); };
const trouble = async (a: OpenAccount, error: unknown, what: string) => {
  if (error instanceof SocialError && error.account) await lost(a);
  else console.error(`Instagram ${what} couldn't be read:`, (error as Error).message);
};

const ALWAYS = 20, MORE = 20;
/**
 * Older posts. Reading every post every two minutes would be too much for Instagram, so we ask how many comments each one has, and read only where that changed.
 * The first look at an account only remembers the numbers and the time, so nobody gets a message about a comment from before it.
 */
async function lookAtOlder(a: OpenAccount, skip: Set<string>, wanted: (post: string) => boolean, look: (post: string, from: number) => Promise<boolean>) {
  const key = `dm_counts:${a.id}`, [row] = await query<{ value: string }>("select value from admin_state where key = $1", [key]);
  const seen = row ? (JSON.parse(row.value) as { from: number; posts: Record<string, number> }) : { from: Date.now(), posts: {} };
  // The newest 100 every time, and everything before those every ten minutes.
  const counts = await instagramCounts(a, !row || (await turn(`dm_deep:${a.id}`, 590)) ? 10 : 1);
  let left = MORE;
  try {
    for (const [post, n] of counts) {
      if (seen.posts[post] === n) continue;
      if (row && n > 0 && !skip.has(post) && wanted(post) && (left-- <= 0 || !(await look(post, seen.from)))) continue; // its turn comes next time
      seen.posts[post] = n;
    }
  } finally {
    await query("insert into admin_state (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value, at = now()", [key, JSON.stringify(seen)]);
  }
}

/** Looks for new comments and messages ourselves. This works without any special approval from Meta, so nothing is missed when its calls don't come. */
export async function findPeople() {
  // Nothing uses up its turn when there is nothing to look for, so a rule switched on a second later is looked at right away.
  const rules = await liveRules(), asked = new Set((await query<{ account_id: string }>("select distinct account_id from dm_jobs where status = 'asked' and sent_at > now() - interval '1 day'")).map((r) => r.account_id));
  if (!rules.length && !asked.size) return;
  const comments = rules.some((r) => r.trigger === "comment" || r.trigger === "live") && (await turn("dm_look", 110)), talks = (asked.size > 0 || rules.some((r) => r.trigger !== "comment" && r.trigger !== "live")) && (await turn("dm_talk", 50));
  if (!comments && !talks) return;
  await Promise.all((await openAccounts()).filter((a) => a.platform === "instagram" && !a.problem).map(async (a) => {
    const mine = rules.filter(isFor(a));
    if (talks && (asked.has(a.id) || mine.some((r) => r.trigger !== "comment" && r.trigger !== "live")))
      try {
        const key = `dm_since:${a.id}`, [seen] = await query<{ value: string }>("select value from admin_state where key = $1", [key]);
        const { messages, upTo } = await instagramMessages(a, Number(seen?.value) || 0);
        for (const m of messages) await hear(a, m, mine);
        await query("insert into admin_state (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value, at = now()", [key, String(upTo)]);
      } catch (error) { await trouble(a, error, "messages"); }
    if (!comments) return;
    try {
      const latest = needsPosts(a, mine) ? await instagramPosts(a, 8) : [], on = mine.filter((r) => r.trigger === "comment");
      await findNext(a, on, latest);
      const posts = new Set(on.flatMap((r) => (r.scope === "chosen" ? r.posts : r.scope === "next" ? [r.found[a.id] ?? ""] : latest.map((p) => p.id))));
      /** False means Instagram was only busy, so it is worth asking again. */
      const look = async (post: string, kind: "comment" | "live", from = 0) => {
        let found: Comment[];
        try { found = await instagramComments(a, post); } catch (error) { if (!(error instanceof SocialError) || error.account) throw error; return !error.again; }
        for (const c of found) if (c.at.getTime() >= from) await consider(a, { ...c, kind }, mine);
        return true;
      };
      const all = [...posts].filter(Boolean), now = new Set(all.slice(0, ALWAYS)), every = on.some((r) => r.scope === "all");
      for (const post of now) await look(post, "comment");
      if (every || all.length > ALWAYS) await lookAtOlder(a, now, (post) => every || posts.has(post), (post, from) => look(post, "comment", from));
      if (mine.some((r) => r.trigger === "live")) for (const live of await instagramLive(a)) await look(live, "live");
    } catch (error) { await trouble(a, error, "comments"); }
  }));
}

/** Instagram's picture links run out after some days, so the ones in the list are read again once a day. */
export async function tidyDms() {
  await query("delete from dm_heard where at < now() - interval '3 days'");
  // Nobody connected the account in time. Instagram gives us 24 hours after someone's message, and 7 days after a comment.
  const late = "The account wasn't connected again in time.";
  await query("update dm_jobs j set status = 'failed', problem = $1 from social_accounts a where a.id = j.account_id and a.problem <> '' and j.status = 'waiting' and coalesce(j.heard_at + interval '24 hours', j.created_at + interval '7 days') < now()", [late]);
  await query("update dm_followups f set status = 'skipped', problem = $1 from dm_jobs j join social_accounts a on a.id = j.account_id where j.comment_id = f.comment_id and a.problem <> '' and f.status = 'waiting' and coalesce(j.heard_at, j.created_at) < now() - interval '24 hours'", [late]);
  const rules = (await query<Live>(`select ${RULE}, r.since, r.found from dm_rules r where r.trigger = 'comment' and r.scope <> 'all'`));
  if (!rules.length) return;
  const posts = (await Promise.all((await openAccounts()).filter((a) => a.platform === "instagram" && !a.problem).map((a) => instagramPosts(a, 50).catch(() => [])))).flat();
  for (const r of rules) {
    const cover = posts.find((p) => p.picture && (r.scope === "chosen" ? r.posts.includes(p.id) : Object.values(r.found).includes(p.id)))?.picture;
    if (cover) await query("update dm_rules set cover = $2 where id = $1", [r.id, cover.slice(0, 2000)]);
  }
}

/* ---------- Answering them ---------- */

const HOURLY = 200; // Instagram allows 750 private replies an hour. Staying well below keeps an account out of trouble.
const MOST_ASKS = 6;
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
type Job = { comment_id: string; account_id: string; kind: Trigger; code: string; person: string; person_id: string; stage: "start" | "check" | "email" | "again"; asks: number; messages: number; followed: boolean | null; email: string; replied: boolean; tries: number; rule: Rule | null };
const fromComment = (job: Pick<Job, "kind">) => job.kind === "comment" || job.kind === "live";
/** Either a question, after which we wait for an answer, or the message itself. */
type Next = { text: string; buttons: DmButton[]; then: "check" | "email" | "sent" };

/** What this person should get now. Returns a string when there is nothing more to send. */
async function decide(a: OpenAccount, job: Job, rule: Rule): Promise<Next | string> {
  const say = (ask: keyof typeof ASKS) => rule.texts[ask]?.trim() || ASKS[ask].text, save = (sql: string, ...values: unknown[]) => query(`update dm_jobs set ${sql} where comment_id = $1`, [job.comment_id, ...values]);
  if (job.asks > MOST_ASKS) return "Stopped after asking several times.";
  if (job.stage === "again") return { text: EMAIL_AGAIN, buttons: [], then: "email" };
  // Instagram only says who follows, and only lets us write more, once the person has answered. So a comment gets one short message with a button first.
  const byComment = fromComment(job);
  if (job.stage === "start" && byComment && (rule.ask_follow || rule.ask_email || rule.followups.length)) return { text: say("open"), buttons: [{ label: ASKS.open.button }], then: "check" };
  if (!byComment || job.stage === "check") {
    const person = !job.person || (rule.ask_follow && job.followed !== true) ? await instagramPerson(a, job.person_id) : {};
    if (!job.person && person.username) { job.person = person.username; await save("person = $2", job.person); }
    if (rule.ask_follow && job.followed !== true) {
      if (person.is_user_follow_business === false) { await save("followed = false"); return { text: say("follow"), buttons: [{ label: `Open @${a.handle}`.slice(0, 20), url: `https://www.instagram.com/${a.handle}/` }, { label: ASKS.follow.button }], then: "check" }; }
      // Only someone who wasn't following when we asked counts as gained. If Instagram doesn't say, they aren't kept waiting.
      if (person.is_user_follow_business) await save(job.followed === false ? "followed = true, followed_at = now()" : "followed = true");
    }
    if (rule.ask_email && !job.email) {
      const [known] = await query<{ email: string }>("select email from dm_jobs where account_id = $1 and person_id = $2 and email <> '' limit 1", [job.account_id, job.person_id]);
      if (!known) return { text: say("email"), buttons: [], then: "email" };
      await save("email = $2", known.email);
    }
  }
  return { text: rule.message, buttons: linked(rule.buttons, job.code, 0), then: "sent" };
}

const fillFor = (a: OpenAccount, person: string) => (text: string) => text.replaceAll("{account}", `@${a.handle}`).replaceAll("{name}", person ? `@${person}` : "there");
const linked = (buttons: Button[], code: string, first: number): DmButton[] => buttons.map((b, i) => ({ label: b.label, url: `${SITE}/go/${code}/${first + i}` }));

async function answerJob(a: OpenAccount, job: Job) {
  const set = (sql: string, ...values: unknown[]) => query(`update dm_jobs set ${sql} where comment_id = $1`, [job.comment_id, ...values]);
  if (!job.rule) return set("status = 'failed', problem = 'The auto DM was deleted.'");
  if (!job.rule.active) return set("status = 'failed', problem = $2", OFF);
  const hold = () => set("status = 'waiting', stage = $2, problem = 'This goes out once the account is connected again.', tries = greatest(tries - 1, 0), next_at = now()", job.stage);
  if (a.problem) return hold();
  try {
    const next = await decide(a, job, job.rule), fill = fillFor(a, job.person); // deciding can find out their name
    if (typeof next === "string") return set("status = 'failed', problem = $2", next);
    const text = fill(next.text);
    // An answer can come back within a second, so we are already waiting for it when the question goes out.
    if (next.then !== "sent") await set("status = 'asked', stage = $2, sent_at = coalesce(sent_at, now())", next.then);
    const to = job.messages === 0 && fromComment(job) ? { comment_id: job.comment_id } : { id: job.person_id };
    const person = await directMessage(a, to, text, next.buttons);
    await set(`messages = messages + 1, sent_at = coalesce(sent_at, now()), reply = $2, problem = '', person_id = case when $3 <> '' then $3 else person_id end${next.then === "sent" ? ", status = 'sent'" : ""}`, text, person);
    // Someone who only commented can't be written to again, so follow-ups need an answer from them first.
    if (next.then === "sent" && (!fromComment(job) || job.asks > 0)) await lineUp(job.comment_id, job.person, job.rule, 0).catch((error: Error) => console.error("A follow-up couldn't be lined up:", error.message));
    const answer = pick(job.rule.replies);
    if (answer && job.kind === "comment" && !job.replied) await publicReply(a, job.comment_id, fill(answer)).then(() => set("replied = true"), (error: Error) => set("problem = $2", `The message went out, but the public reply didn't: ${error.message}`.slice(0, 300)));
  } catch (error) {
    const known = error instanceof SocialError, again = known && error.again && job.tries < 5;
    if (known && error.account) { await lost(a); return hold(); }
    await set("status = $2, stage = $5, problem = $3, next_at = now() + make_interval(mins => $4::int)", again ? "waiting" : "failed", known ? error.message : "Something went wrong on our side.", 3 ** job.tries, job.stage);
    if (!known) console.error("Auto DM:", error);
  }
}

/** Sends what is waiting, a few at a time for each account. */
export async function sendMessages() {
  const jobs = await query<Job>(
    `with due as (select j.comment_id from dm_jobs j join social_accounts c on c.id = j.account_id and c.problem = '' where j.status = 'waiting' and j.next_at <= now() and (select count(*) from dm_jobs s where s.account_id = j.account_id and s.sent_at > now() - interval '1 hour') < ${HOURLY} order by j.next_at limit 20 for update of j skip locked),
       mine as (update dm_jobs j set next_at = now() + interval '5 minutes', tries = tries + 1 from due where j.comment_id = due.comment_id returning j.*)
     select m.comment_id, m.account_id, m.kind, m.code, m.person, m.person_id, m.stage, m.asks, m.messages, m.followed, m.email, m.replied, m.tries, to_jsonb(r) as rule from mine m left join dm_rules r on r.id = m.rule_id`);
  const accounts = new Map((jobs.length ? await openAccounts([...new Set(jobs.map((j) => j.account_id))]) : []).map((a) => [a.id, a]));
  for (const job of jobs) await answerJob(accounts.get(job.account_id)!, job);
  return jobs.length;
}

/* ---------- Following up ---------- */

/** The next follow-up waits from the moment the message before it went out. */
const lineUp = async (jobId: string, person: string, rule: Rule, step: number) => {
  const next = rule.followups[step];
  if (next) await query("insert into dm_followups (comment_id, step, person, due_at) values ($1, $2, $3, now() + make_interval(mins => $4::int)) on conflict do nothing", [jobId, step, person, next.wait]);
};

type Follow = { comment_id: string; step: number; tries: number; account_id: string; code: string; person: string; person_id: string; open: boolean; rule: Rule | null };
/** Sends the follow-ups whose time has come. They have an hourly limit of their own, so they never hold up a first answer. */
export async function sendFollowUps() {
  const due = await query<Follow>(
    `with due as (select f.comment_id, f.step from dm_followups f join dm_jobs j on j.comment_id = f.comment_id join social_accounts c on c.id = j.account_id and c.problem = '' where f.status = 'waiting' and f.due_at <= now()
         and (select count(*) from dm_followups s join dm_jobs i on i.comment_id = s.comment_id where i.account_id = j.account_id and s.sent_at > now() - interval '1 hour') < ${HOURLY} order by f.due_at limit 20 for update of f skip locked),
       mine as (update dm_followups f set due_at = now() + interval '5 minutes', tries = tries + 1 from due where f.comment_id = due.comment_id and f.step = due.step returning f.comment_id, f.step, f.tries)
     select m.comment_id, m.step, m.tries, j.account_id, j.code, j.person, j.person_id, coalesce(j.heard_at > now() - interval '24 hours', false) as open, to_jsonb(r) as rule
       from mine m join dm_jobs j on j.comment_id = m.comment_id left join dm_rules r on r.id = j.rule_id`);
  const accounts = new Map((due.length ? await openAccounts([...new Set(due.map((f) => f.account_id))]) : []).map((a) => [a.id, a]));
  for (const f of due) await followUp(accounts.get(f.account_id)!, f);
  return due.length;
}

async function followUp(a: OpenAccount, f: Follow) {
  const set = (sql: string, ...values: unknown[]) => query(`update dm_followups set ${sql} where comment_id = $1 and step = $2`, [f.comment_id, f.step, ...values]);
  const now = f.rule?.followups[f.step];
  const stop = !f.rule ? "The auto DM was deleted." : !f.rule.active ? OFF : !now ? "This follow-up was removed." : !f.open ? "Instagram's 24 hours were over." : "";
  if (stop || !f.rule || !now) return set("status = 'skipped', problem = $3", stop);
  const hold = () => set("status = 'waiting', problem = '', tries = greatest(tries - 1, 0), due_at = now()");
  if (a.problem) return hold();
  try {
    const text = fillFor(a, f.person)(now.message);
    await directMessage(a, { id: f.person_id }, text, linked(now.buttons, f.code, (f.step + 1) * 3));
    await set("status = 'sent', sent_at = now(), body = $3, problem = ''", text);
  } catch (error) {
    const known = error instanceof SocialError, again = known && error.again && f.tries < 5;
    if (known && error.account) { await lost(a); return hold(); }
    if (!known) console.error("Auto DM follow-up:", error);
    return set("status = $3, problem = $4, due_at = now() + make_interval(mins => $5::int)", again ? "waiting" : "failed", known ? error.message : "Something went wrong on our side.", 3 ** f.tries);
  }
  await lineUp(f.comment_id, f.person, f.rule, f.step + 1);
}
