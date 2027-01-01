/* YouTube videos, comments and auto replies. */
import "server-only";
import { query } from "./db.ts";
import { matches } from "./dm-text.ts";
import { ask, freshToken, SocialError } from "./social-api.ts";
import { openAccounts, setProblem, type OpenAccount } from "./social.ts";

/**
 * Running a YouTube channel: its comments, its list of videos, big uploads, and public replies that go out by themselves.
 * YouTube has no private messages, so an answer to a comment is always a public reply.
 * Google gives each project 10,000 points a day. Reading costs 1, and every reply costs 50.
 */
const API = "https://youtube.googleapis.com/youtube/v3";

/* ---------- Comments ---------- */

export type YtReply = { id: string; person: string; text: string; at: string; ours: boolean };
export type YtComment = { id: string; video: string; person: string; personId: string; avatar: string; text: string; at: string; likes: number; replies: YtReply[]; more: number; answered: boolean };
type Snippet = { authorDisplayName?: string; authorProfileImageUrl?: string; authorChannelId?: { value?: string }; textDisplay?: string; publishedAt: string; likeCount?: number };
type Thread = { snippet: { videoId?: string; totalReplyCount?: number; topLevelComment: { id: string; snippet: Snippet } }; replies?: { comments?: { id: string; snippet: Snippet }[] } };

/** The newest comments on all of the channel's videos. */
export async function youtubeComments(a: OpenAccount): Promise<YtComment[]> {
  const { data } = await ask<{ items?: Thread[] }>(`${API}/commentThreads?${new URLSearchParams({ part: "snippet,replies", allThreadsRelatedToChannelId: a.external_id, order: "time", maxResults: "100", textFormat: "plainText" })}`, { token: await freshToken(a) });
  const ours = (s: Snippet) => s.authorChannelId?.value === a.external_id;
  return (data.items ?? []).filter((t) => t.snippet.videoId).map((t) => {
    const top = t.snippet.topLevelComment, replies = (t.replies?.comments ?? []).map((r) => ({ id: r.id, person: r.snippet.authorDisplayName ?? "", text: r.snippet.textDisplay ?? "", at: r.snippet.publishedAt, ours: ours(r.snippet) })).sort((x, y) => x.at.localeCompare(y.at));
    return {
      id: top.id, video: t.snippet.videoId!, person: top.snippet.authorDisplayName ?? "", personId: top.snippet.authorChannelId?.value ?? "", avatar: top.snippet.authorProfileImageUrl ?? "", text: top.snippet.textDisplay ?? "", at: top.snippet.publishedAt, likes: top.snippet.likeCount ?? 0,
      replies, more: Math.max(0, (t.snippet.totalReplyCount ?? 0) - replies.length), answered: ours(top.snippet) || replies.some((r) => r.ours),
    };
  });
}

export const youtubeReply = async (a: OpenAccount, comment: string, text: string) =>
  (await ask<{ id: string }>(`${API}/comments?part=snippet`, { token: await freshToken(a), json: { snippet: { parentId: comment, textOriginal: text } } })).data.id;

/** Takes a comment off the video. */
export const youtubeHide = async (a: OpenAccount, comment: string) => { await ask(`${API}/comments/setModerationStatus?${new URLSearchParams({ id: comment, moderationStatus: "rejected" })}`, { method: "POST", token: await freshToken(a) }); };

/** Whether we already answered, for when an earlier try ended without a clear yes or no. */
async function alreadyAnswered(a: OpenAccount, comment: string): Promise<boolean> {
  const { data } = await ask<{ items?: { snippet: Snippet }[] }>(`${API}/comments?${new URLSearchParams({ part: "snippet", parentId: comment, maxResults: "100" })}`, { token: await freshToken(a) });
  return (data.items ?? []).some((c) => c.snippet.authorChannelId?.value === a.external_id);
}

/* ---------- Videos ---------- */

export type Privacy = "public" | "unlisted" | "private";
export type YtVideo = { id: string; title: string; picture: string; at: string; privacy: Privacy; publishAt: string | null; length: string; views: number; likes: number; comments: number };
type Video = {
  id: string; contentDetails?: { duration?: string }; statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
  snippet: { title: string; description?: string; publishedAt: string; thumbnails?: Record<string, { url?: string }> };
  status: { privacyStatus: Privacy; publishAt?: string; embeddable?: boolean };
};
const readVideos = async (token: string, ids: string[]) => (ids.length ? (await ask<{ items?: Video[] }>(`${API}/videos?${new URLSearchParams({ part: "snippet,status,statistics,contentDetails", id: ids.join(","), maxResults: "50" })}`, { token })).data.items ?? [] : []);

/** "PT1H2M3S" becomes "1:02:03". */
const clockTime = (iso = "") => { const [, d, h, m, s] = (iso.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/) ?? []).map(Number), hours = (d || 0) * 24 + (h || 0), two = (n: number) => String(n || 0).padStart(2, "0"); return hours ? `${hours}:${two(m!)}:${two(s!)}` : `${m || 0}:${two(s!)}`; };

/** The IDs of the channel's videos, newest first, up to `most` of them. Each page of 50 costs one point. */
async function uploadIds(token: string, most: number): Promise<string[]> {
  const { data: channel } = await ask<{ items?: { contentDetails?: { relatedPlaylists?: { uploads?: string } } }[] }>(`${API}/channels?part=contentDetails&mine=true`, { token });
  const uploads = channel.items?.[0]?.contentDetails?.relatedPlaylists?.uploads, ids: string[] = [];
  for (let page: string | undefined = ""; uploads && page !== undefined && ids.length < most;) {
    const asked: string = page;
    // A channel without a single video has no such list yet.
    const { data }: { data: { items?: { contentDetails: { videoId: string } }[]; nextPageToken?: string } } = await ask<{ items?: { contentDetails: { videoId: string } }[]; nextPageToken?: string }>(`${API}/playlistItems?${new URLSearchParams({ part: "contentDetails", playlistId: uploads, maxResults: "50", ...(asked && { pageToken: asked }) })}`, { token }).catch((error: SocialError) => { if (error.again || error.account || asked) throw error; return { data: {} }; });
    ids.push(...(data.items ?? []).map((i) => i.contentDetails.videoId));
    page = data.nextPageToken;
  }
  return [...new Set(ids)];
}

/** The latest videos, private and scheduled ones too. */
export async function youtubeVideos(a: OpenAccount): Promise<YtVideo[]> {
  const token = await freshToken(a), n = (text?: string) => Number(text ?? 0);
  return (await readVideos(token, (await uploadIds(token, 50)).slice(0, 50))).map((v) => ({
    id: v.id, title: v.snippet.title, picture: v.snippet.thumbnails?.medium?.url ?? v.snippet.thumbnails?.default?.url ?? "", at: v.snippet.publishedAt, privacy: v.status.privacyStatus, publishAt: v.status.publishAt ?? null,
    length: clockTime(v.contentDetails?.duration), views: n(v.statistics?.viewCount), likes: n(v.statistics?.likeCount), comments: n(v.statistics?.commentCount),
  }));
}

/** YouTube's own list of uploads silently leaves some public videos out. Searching the channel finds those too, at 100 points a page, so this only runs when someone asks for everything. */
async function searchIds(token: string, channel: string): Promise<string[]> {
  const ids: string[] = [];
  for (let page: string | undefined = "", turns = 0; page !== undefined && turns < 12; turns++) {
    const asked: string = page;
    const { data }: { data: { items?: { id: { videoId?: string } }[]; nextPageToken?: string } } = await ask(`${API}/search?${new URLSearchParams({ part: "id", channelId: channel, type: "video", order: "date", maxResults: "50", ...(asked && { pageToken: asked }) })}`, { token });
    ids.push(...(data.items ?? []).flatMap((i) => i.id.videoId ?? []));
    page = data.items?.length ? data.nextPageToken : undefined;
  }
  return ids;
}

/** What a course lesson needs from a video. `embeds` is false when YouTube won't play it on other sites. */
export type YtPick = { id: string; title: string; about: string; at: string; privacy: Privacy; seconds: number; embeds: boolean };
/** Every video on the channel, for filling a course. A channel with 1,000 videos costs about 1,000 of the day's 10,000 points. */
export async function youtubeAll(a: OpenAccount): Promise<YtPick[]> {
  const token = await freshToken(a), [listed, found] = await Promise.all([uploadIds(token, 2000), searchIds(token, a.external_id).catch((): string[] => [])]), ids = [...new Set([...listed, ...found])];
  const pages = await Promise.all(Array.from({ length: Math.ceil(ids.length / 50) }, (_, i) => readVideos(token, ids.slice(i * 50, i * 50 + 50))));
  return pages.flat().sort((x, y) => y.snippet.publishedAt.localeCompare(x.snippet.publishedAt)).map((v) => ({ id: v.id, title: v.snippet.title, about: (v.snippet.description ?? "").slice(0, 2000), at: v.snippet.publishedAt, privacy: v.status.privacyStatus, seconds: clockTime(v.contentDetails?.duration).split(":").reduce((n, part) => n * 60 + Number(part), 0), embeds: v.status.embeddable !== false }));
}

/** `publishAt` means YouTube itself makes it public then. `altered` says it looks real but was made or changed with AI. */
export type NewVideo = { title: string; description: string; tags: string[]; privacy: Privacy; publishAt: string | null; altered: boolean; notify: boolean; size: number; type: string };
/** Opens an upload that the browser then sends straight to YouTube, so a video of any size never passes through this site. The address only works for this one video. */
export async function youtubeStart(a: OpenAccount, video: NewVideo, origin: string): Promise<string> {
  const { headers } = await ask(`https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status&notifySubscribers=${video.notify}`, {
    token: await freshToken(a), headers: { "X-Upload-Content-Length": String(video.size), "X-Upload-Content-Type": video.type, Origin: origin },
    json: {
      snippet: { title: video.title, description: video.description, tags: video.tags, categoryId: "27" },
      status: { privacyStatus: video.publishAt ? "private" : video.privacy, ...(video.publishAt && { publishAt: video.publishAt }), containsSyntheticMedia: video.altered, selfDeclaredMadeForKids: false },
    },
  });
  const address = headers.get("location");
  if (!address) throw new SocialError("YouTube didn't start the upload.", true);
  return address;
}

export async function youtubeThumbnail(a: OpenAccount, id: string, picture: ArrayBuffer) {
  const reply = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?${new URLSearchParams({ videoId: id, uploadType: "media" })}`, { method: "POST", headers: { Authorization: `Bearer ${await freshToken(a)}`, "Content-Type": "image/jpeg" }, body: picture, signal: AbortSignal.timeout(45_000) });
  if (reply.ok) return;
  const data = (await reply.json().catch(() => ({}))) as { error?: { message?: string } };
  throw new SocialError(reply.status === 403 ? "YouTube only takes your own thumbnail once the channel is verified by phone, at youtube.com/verify." : data.error?.message ?? `YouTube replied with error ${reply.status}.`);
}

/* ---------- Automatic replies ---------- */

/** Empty `accounts` means every channel, empty `videos` every video, and empty `words` any comment. */
export type YtRule = { id: string; name: string; accounts: string[]; videos: string[]; words: string[]; replies: string[]; active: boolean };
export type YtRuleInput = Omit<YtRule, "id" | "active"> & { id: string | null };
export type YtRuleRow = YtRule & { runs: number; waiting: number; failed: number };
const RULE = "r.id, r.name, r.accounts, r.videos, r.words, r.replies, r.active";
export const listYtRules = () => query<YtRuleRow>(`select ${RULE}, r.runs, (select count(*)::int from yt_jobs j where j.rule_id = r.id and j.status = 'waiting') as waiting, (select count(*)::int from yt_jobs j where j.rule_id = r.id and j.status = 'failed') as failed from yt_rules r order by r.created_at desc`);
export const saveYtRule = async (r: YtRuleInput) => {
  const values = [r.name, JSON.stringify(r.accounts), JSON.stringify(r.videos), JSON.stringify(r.words), JSON.stringify(r.replies)];
  return (await query<{ id: string }>(r.id
    ? "update yt_rules set name = $1, accounts = $2::jsonb, videos = $3::jsonb, words = $4::jsonb, replies = $5::jsonb where id = $6 returning id"
    : "insert into yt_rules (name, accounts, videos, words, replies, active) values ($1, $2::jsonb, $3::jsonb, $4::jsonb, $5::jsonb, true) returning id", r.id ? [...values, r.id] : values))[0]?.id ?? null;
};
/** Turning a rule on starts from now, so old comments are left alone. */
export const setYtRule = async (id: string, active: boolean) => (await query("update yt_rules set active = $2, since = case when $2 and not active then now() else since end where id = $1 returning id", [id, active])).length > 0;
export const removeYtRule = (id: string) => query("delete from yt_rules where id = $1", [id]);

export type YtSent = { comment_id: string; video_id: string; person: string; body: string; reply: string; status: "waiting" | "sent" | "failed"; problem: string; at: Date; rule: string | null };
export const listYtSent = () => query<YtSent>("select j.comment_id, j.video_id, j.person, j.body, j.reply, j.status, j.problem, coalesce(j.sent_at, j.created_at) as at, r.name as rule from yt_jobs j left join yt_rules r on r.id = j.rule_id order by j.created_at desc limit 100");

const turn = async (key: string, seconds: number) => (await query("insert into admin_state (key) values ($1) on conflict (key) do update set at = now() where admin_state.at < now() - make_interval(secs => $2::int) returning key", [key, seconds])).length > 0;

/** Looks for new comments that a rule is about. Each person gets one reply on a video from a rule, and a comment we already answered by hand is left alone. */
export async function findComments() {
  const rules = await query<YtRule & { since: Date }>(`select ${RULE}, r.since from yt_rules r where r.active order by jsonb_array_length(r.videos) = 0, jsonb_array_length(r.words) = 0, r.created_at`);
  if (!rules.length || !(await turn("yt_look", 110))) return;
  for (const a of (await openAccounts()).filter((a) => a.platform === "youtube" && !a.problem)) {
    const mine = rules.filter((r) => !r.accounts.length || r.accounts.includes(a.id));
    if (!mine.length) continue;
    try {
      // Oldest first, so the first of someone's comments is the one that is answered.
      for (const c of (await youtubeComments(a)).reverse()) {
        const at = Date.parse(c.at);
        if (c.answered || Date.now() - at > 2 * 86_400_000) continue;
        const rule = mine.find((r) => (!r.videos.length || r.videos.includes(c.video)) && at >= new Date(r.since).getTime() - 999 && matches(r.words, c.text));
        if (rule) await query(
          `insert into yt_jobs (comment_id, rule_id, account_id, video_id, person, person_id, body) select $1, $2, $3, $4::text, $5, $6::text, $7
           where not exists (select 1 from yt_jobs where rule_id = $2 and video_id = $4::text and person_id = $6::text and $6::text <> '') on conflict do nothing`, [c.id, rule.id, a.id, c.video, c.person.slice(0, 120), c.personId, c.text.slice(0, 500)]);
      }
    } catch (error) {
      if (error instanceof SocialError && error.account) await setProblem(a.id, "Connect this account again.");
      else console.error("YouTube comments couldn't be read:", (error as Error).message);
    }
  }
}

/** Google's free 10,000 points allow 200 replies a day. This leaves room for looking and for your own replies, and a slow pace doesn't look like spam. */
const DAILY = 120, HOURLY = 30;
type Job = { comment_id: string; account_id: string; person: string; tries: number; replies: string[] | null };
export async function sendReplies() {
  const due = "status = 'waiting' and next_at <= now()";
  if (!(await query(`select 1 from yt_jobs where ${due} limit 1`)).length) return;
  const [sent] = await query<{ hour: number; day: number }>("select count(*) filter (where sent_at > now() - interval '1 hour')::int as hour, count(*)::int as day from yt_jobs where sent_at > now() - interval '24 hours'");
  const room = Math.min(5, HOURLY - sent!.hour, DAILY - sent!.day);
  if (room <= 0) { await query(`update yt_jobs set next_at = now() + interval '20 minutes' where ${due}`); return; }
  const jobs = await query<Job>(
    `with due as (select comment_id from yt_jobs where ${due} order by next_at limit $1 for update skip locked),
       mine as (update yt_jobs j set next_at = now() + interval '5 minutes', tries = tries + 1 from due where j.comment_id = due.comment_id returning j.*)
     select m.comment_id, m.account_id, m.person, m.tries, r.replies from mine m left join yt_rules r on r.id = m.rule_id`, [room]);
  const accounts = new Map((jobs.length ? await openAccounts([...new Set(jobs.map((j) => j.account_id))]) : []).map((a) => [a.id, a]));
  for (const job of jobs) {
    const set = (sql: string, ...values: unknown[]) => query(`update yt_jobs set ${sql} where comment_id = $1`, [job.comment_id, ...values]), a = accounts.get(job.account_id)!;
    if (!job.replies?.length) { await set("status = 'failed', problem = 'The auto reply was deleted.'"); continue; }
    const text = job.replies[Math.floor(Math.random() * job.replies.length)]!.replaceAll("{name}", job.person || "there");
    try {
      if (job.tries === 1 || !(await alreadyAnswered(a, job.comment_id))) await youtubeReply(a, job.comment_id, text);
      await query("with done as (update yt_jobs set status = 'sent', sent_at = now(), reply = $2, problem = '' where comment_id = $1 returning rule_id) update yt_rules set runs = runs + 1 where id in (select rule_id from done)", [job.comment_id, text]);
    } catch (error) {
      const known = error instanceof SocialError, again = known && error.again && job.tries < 5;
      if (known && error.account) await setProblem(a.id, "Connect this account again.");
      await set("status = $2, problem = $3, next_at = now() + make_interval(mins => $4::int)", again ? "waiting" : "failed", known ? error.message : "Something went wrong on our side.", 5 * 4 ** (job.tries - 1));
      if (!known) console.error("YouTube reply:", error);
    }
  }
}

/** YouTube lets us keep what people wrote for 30 days. */
export const tidyReplies = () => query("delete from yt_jobs where created_at < now() - interval '30 days'");
