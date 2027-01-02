/* Does the work that waits: posts, auto DMs, follow-ups, YouTube replies, and the nightly clean-up. The minute clock starts it. */
import "server-only";
import { findPeople, sendFollowUps, sendMessages, tidyDms } from "./auto-dm.ts";
import { query } from "./db.ts";
import { keyedHash } from "./session.ts";
import { findPaid, UNSURE } from "./settle.ts";
import { sheetReady, syncSheet } from "./sheet.ts";
import { SITE } from "./site-url.ts";
import { freshToken, publish, readFollowers, SocialError, type Step } from "./social-api.ts";
import { openAccounts, saveFollowers, setProblem } from "./social.ts";
import { removeMedia, type Media } from "./storage.ts";
import { findComments, sendReplies, tidyReplies } from "./youtube.ts";

type Due = { id: string; account_id: string; step: Step; tries: number; title: string; caption: string; link: string; privacy: string; media: Media[] };

/** Takes posts whose time has come. A post being worked on is hidden from other workers for a while, and comes back if its worker stopped half-way. */
const take = () => query<Due>(
  `with due as (select t.id from social_targets t join social_posts p on p.id = t.post_id where p.status = 'queued' and t.status in ('waiting', 'working') and t.next_at <= now() order by t.next_at limit 4 for update of t skip locked),
     mine as (update social_targets t set status = 'working', tries = tries + 1, next_at = now() + interval '6 minutes' from due where t.id = due.id returning t.id, t.account_id, t.post_id, t.step, t.tries)
   select m.id, m.account_id, m.step, m.tries, p.title, p.caption, p.link, p.privacy,
     coalesce((select jsonb_agg(to_jsonb(x) order by o.n) from jsonb_array_elements_text(p.media) with ordinality o(id, n) join media x on x.id = o.id::uuid), '[]') as media
   from mine m join social_posts p on p.id = m.post_id`);

const MAX_LOOKS = 40;
async function work(job: Due) {
  const save = (step: Step) => query("update social_targets set step = $2::jsonb where id = $1", [job.id, JSON.stringify(step)]);
  const fail = (problem: string) => query("update social_targets set status = 'failed', problem = $2 where id = $1", [job.id, problem.slice(0, 300)]);
  const later = (seconds: number, problem = "") => query("update social_targets set status = 'waiting', problem = $3, next_at = now() + make_interval(secs => $2::int) where id = $1", [job.id, seconds, problem.slice(0, 300)]);
  // The last attempt stopped after we asked the platform to post and before we heard back. Trying again could post it twice.
  if (job.step.sending) return fail("We lost contact just as this was being posted. Look at the account first, and only try again if it isn't there.");
  const [account] = await openAccounts([job.account_id]);
  if (!account) return;
  if (job.media.some((m) => m.gone)) return fail("The file has been deleted from storage.");
  if (!job.step.container && !job.step.children && !job.step.asset) {
    const [{ n }] = (await query<{ n: number }>("select count(*)::int as n from social_targets where account_id = $1 and posted_at > now() - interval '24 hours'", [account.id])) as [{ n: number }];
    if (n >= account.daily_limit) { await query("update social_targets set tries = 0 where id = $1", [job.id]); return later(1800, `Waiting: this account has reached its ${account.daily_limit} posts for 24 hours.`); }
  }
  try {
    const result = await publish(account, job, job.step, save);
    if ("wait" in result) { if (job.tries >= MAX_LOOKS) return fail("It was still being processed after a long wait."); await save(result.step); return later(result.wait); }
    await query("update social_targets set status = 'posted', external_id = $2, link = $3, problem = '', posted_at = now() where id = $1", [job.id, result.id, result.link]);
  } catch (error) {
    if (!(error instanceof SocialError)) { console.error("A post failed:", error); return fail("Something went wrong on our side."); }
    if (error.account) await setProblem(account.id, "Connect this account again.");
    const [now] = await query<{ step: Step }>("select step from social_targets where id = $1", [job.id]);
    // A refusal means it wasn't posted, so it is safe to go again. Silence after sending is not.
    if (error.again && !now?.step.sending && job.tries < 6) return later(60 * job.tries, error.message);
    await fail(error.again && now?.step.sending ? "We lost contact just as this was being posted. Look at the account first, and only try again if it isn't there." : error.message);
  }
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Posts what is due and answers people. Safe to start many times at once. It keeps going for a few minutes while something is nearly ready. */
export async function runDue(seconds = 240) {
  const end = Date.now() + seconds * 1000;
  await findPaid().catch((error: Error) => console.error("Unpaid orders couldn't be checked:", error.message));
  try {
    await Promise.all([findPeople(), findComments()]);
    for (;;) {
      const jobs = await take();
      await Promise.all([...jobs.map(work), sendMessages(), sendFollowUps(), sendReplies()]);
      if (jobs.length) continue;
      const [next] = await query<{ wait: number | null }>("select extract(epoch from min(t.next_at) - now())::float8 as wait from social_targets t join social_posts p on p.id = t.post_id where p.status = 'queued' and t.status = 'waiting'");
      if (next?.wait == null || next.wait > 45 || Date.now() + next.wait * 1000 > end - 30_000) return;
      await sleep(Math.max(500, next.wait * 1000 + 200));
    }
  } catch (error) {
    console.error("The worker stopped:", (error as Error).message);
  }
}

/** Once a day: clears old codes, sends anything the Sheet missed, counts followers, renews keys before they run out, and deletes videos that have been posted everywhere. */
export async function daily() {
  await query("delete from rate_limits where resets_at < now()");
  await query("delete from login_codes where expires_at < now()");
  if (await sheetReady()) await syncSheet().catch((error: Error) => console.error("The Sheet couldn't be updated:", error.message));
  for (const a of await openAccounts()) {
    if (a.problem) continue;
    try { await freshToken(a); const n = await readFollowers(a); await query("update social_accounts set followers = coalesce($2, followers), checked_at = now() where id = $1", [a.id, n]); if (n !== null) await saveFollowers(a.id, n); }
    catch (error) { if (error instanceof SocialError && error.account) await setProblem(a.id, "Connect this account again."); }
  }
  await tidyDms().catch((error: Error) => console.error("The auto DMs couldn't be tidied:", error.message));
  await tidyReplies();
  const old = await query<Media>(
    `select m.* from media m where m.purpose = 'social' and (m.ready or m.path like 'drive:%') and not m.gone and m.path not like 'link:%' and m.created_at < now() - interval '2 days'
       and not exists (select 1 from social_posts p where p.media ? m.id::text and (p.status = 'draft' or exists (select 1 from social_targets t where t.post_id = p.id and (t.status <> 'posted' or t.posted_at > now() - interval '2 days')))) limit 50`);
  for (const m of old) await removeMedia(m).catch((error: Error) => console.error("A file couldn't be deleted:", error.message));
  if (await clockRuns()) await startClock(); // so a new version of the site also gets its new clock
  await query("delete from visitors where day < (now() at time zone 'Asia/Kolkata')::date - 400");
}

/* ---------- The clock ---------- */

/** The password our own database uses to wake the site. */
export const clockKey = () => keyedHash("clock");
const JOB = "mts-clock", DAILY = "mts-daily";

const text = (value: string) => `'${value.replaceAll("'", "''")}'`;
const wake = (route: string) => `select net.http_post(url := ${text(SITE + route)}, headers := jsonb_build_object('Authorization', ${text(`Bearer ${clockKey()}`)}, 'Content-Type', 'application/json'), body := '{}'::jsonb)`;
/** What the database runs every minute. It only calls the site when something is waiting. */
const clockJob = () => `${wake("/api/cron/clock")}
  where exists (select 1 from public.social_targets t join public.social_posts p on p.id = t.post_id where p.status = 'queued' and t.status in ('waiting', 'working') and t.next_at <= now())
     or exists (select 1 ${UNSURE})
     or exists (select 1 from public.dm_jobs where status = 'waiting' and next_at <= now())
     or exists (select 1 from public.dm_followups where status = 'waiting' and due_at <= now())
     or exists (select 1 from public.dm_jobs where status = 'asked' and sent_at > now() - interval '20 minutes')
     or exists (select 1 from public.yt_jobs where status = 'waiting' and next_at <= now())
     or (exists (select 1 from public.sheet_queue where queued_at < now() - interval '40 seconds') and exists (select 1 from public.settings where key = 'google_sheet')
         and (extract(minute from now())::int % 10 = 0 or not exists (select 1 from public.admin_state where key = 'sheet' and value <> '')))
     or (extract(minute from now())::int % 2 = 0 and (exists (select 1 from public.dm_rules where active) or exists (select 1 from public.yt_rules where active)))`;

/**
 * Vercel's free plan only runs a job once a day, so Supabase wakes the site instead. It looks every minute, and only calls when something is due.
 * Returns false where that isn't possible, such as on your own computer.
 */
export async function startClock(): Promise<boolean> {
  try {
    await query("create extension if not exists pg_cron");
    await query("create extension if not exists pg_net");
    await query("select cron.schedule($1, '* * * * *', $2)", [JOB, clockJob()]);
    await query("select cron.schedule($1, '30 20 * * *', $2)", [DAILY, wake("/api/cron/clock?daily=1")]); // 2 at night in India
    return true;
  } catch (error) {
    console.error("The clock couldn't be started:", (error as Error).message);
    return false;
  }
}
/** Asks whether the scheduler is there at all first. A missing table would make lib/db.ts set up the whole database again. */
export async function clockRuns(): Promise<boolean> {
  try {
    if (!(await query("select 1 where to_regclass('cron.job') is not null")).length) return false;
    return (await query("select 1 from cron.job where jobname in ($1, $2) and active", [JOB, DAILY])).length === 2;
  } catch { return false; }
}
/** A new version of the site can look for more things. This gives a running clock its new list, and never starts one that is off. */
export async function freshClock() {
  if (!(await clockRuns())) return;
  const [now] = await query<{ command: string }>("select command from cron.job where jobname = $1", [JOB]);
  if (now && now.command !== clockJob()) await startClock();
}
