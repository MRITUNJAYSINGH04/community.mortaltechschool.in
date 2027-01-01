/* Talks to Instagram, Facebook, YouTube and LinkedIn, only through their official APIs. */
import "server-only";
import { appKeys, type AppKeys } from "./apps.ts";
import { linkTo, type Media } from "./storage.ts";
import { saveToken, type NewAccount, type OpenAccount } from "./social.ts";

/**
 * The official API of each platform, and nothing else: no passwords, no browser pretending to be a phone, no proxies. That is what keeps accounts safe.
 * Checked against each platform's own documentation on 1 January 2027.
 */
const META = "v27.0", GRAPH = `https://graph.facebook.com/${META}`, LINKEDIN = "202611";

/** `again` means trying later may work. `account` means the account has to be connected again. */
export class SocialError extends Error {
  readonly again: boolean;
  readonly account: boolean;
  constructor(message: string, again = false, account = false) { super(message); this.again = again; this.account = account; }
}

type Json = Record<string, unknown>;
export async function ask<T = Json>(url: string, options: { method?: string; token?: string; json?: unknown; form?: Record<string, string>; headers?: Record<string, string> } = {}): Promise<{ data: T; headers: Headers }> {
  let reply: Response;
  try {
    reply = await fetch(url, {
      method: options.method ?? (options.json || options.form ? "POST" : "GET"), cache: "no-store", signal: AbortSignal.timeout(45_000),
      headers: { ...(options.token && { Authorization: `Bearer ${options.token}` }), ...(options.json !== undefined && { "Content-Type": "application/json" }), ...options.headers },
      body: options.json !== undefined ? JSON.stringify(options.json) : options.form ? new URLSearchParams(options.form) : undefined,
    });
  } catch {
    throw new SocialError(`${new URL(url).hostname} didn't answer.`, true);
  }
  const text = await reply.text();
  let data: Json = {};
  try { data = text ? (JSON.parse(text) as Json) : {}; } catch { /* an empty or broken reply is handled by its status */ }
  if (reply.ok) return { data: data as T, headers: reply.headers };
  const error = (typeof data.error === "object" && data.error ? data.error : data) as { message?: string; error_user_msg?: string; error_description?: string; code?: number; errors?: { reason?: string }[] };
  // Google says "forbidden" for this, but it only means today's free share is used up.
  const reason = Array.isArray(error.errors) ? error.errors[0]?.reason ?? "" : "", spent = /quota|rateLimit/i.test(reason);
  if (spent) throw new SocialError("Google's free limit for today is used up. It starts again around 1 in the afternoon, India time.", true);
  const message = (error.error_user_msg || error.message || error.error_description || (typeof data.error_message === "string" ? data.error_message : "") || `It replied with error ${reply.status}.`).slice(0, 280);
  const signedOut = reply.status === 401 || error.code === 190 || data.error === "invalid_grant";
  throw new SocialError(message, !signedOut && (reply.status >= 500 || reply.status === 429 || [1, 2, 4, 17, 32, 613].includes(error.code ?? 0)), signedOut);
}

/* ---------- Signing in to each platform ---------- */

/** Instagram isn't here: what it asks for is part of the configuration made in Meta's dashboard. */
const SCOPES = {
  facebook: "pages_show_list,pages_read_engagement,pages_manage_posts",
  /** This one covers videos and comments. Google has no smaller one for answering comments. */
  youtube: "https://www.googleapis.com/auth/youtube.force-ssl",
  linkedin: "openid profile w_member_social",
};
export type SocialApp = keyof typeof SCOPES | "instagram";

/** The platform's own sign-in page. It always asks which account, so several can be added one after another. */
export function authorizeUrl(app: SocialApp, keys: AppKeys, back: string, state: string): string {
  // Meta's "Unified login", the only one new apps get. It shows both ways in, with Instagram or with Facebook, and needs no Facebook Page.
  if (app === "instagram") return `https://www.facebook.com/dialog/oauth?${new URLSearchParams({ client_id: keys.id, config_id: keys.config ?? "", redirect_uri: back, response_type: "code", prompt: "login", state })}`;
  const base = { client_id: keys.id, redirect_uri: back, response_type: "code", scope: SCOPES[app], state };
  const go = (url: string, extra: Record<string, string> = {}) => `${url}?${new URLSearchParams({ ...base, ...extra })}`;
  if (app === "facebook") return go(`https://www.facebook.com/${META}/dialog/oauth`, { auth_type: "rerequest" });
  if (app === "youtube") return go("https://accounts.google.com/o/oauth2/v2/auth", { access_type: "offline", prompt: "consent select_account" });
  return go("https://www.linkedin.com/oauth/v2/authorization");
}

const inSeconds = (n: unknown) => (Number(n) > 0 ? new Date(Date.now() + Number(n) * 1000) : null);

/** Swaps the code from the sign-in page for keys, and reads who each account is. A Facebook sign-in can bring several Pages. */
export async function finishConnect(app: SocialApp, keys: AppKeys, back: string, code: string): Promise<NewAccount[]> {
  const swap = { client_id: keys.id, client_secret: keys.secret, redirect_uri: back, code, grant_type: "authorization_code" };
  if (app === "instagram") {
    const trade = (extra: Record<string, string>) => ask<{ access_token?: string; expires_in?: number }>(`${GRAPH}/oauth/access_token?${new URLSearchParams({ client_id: keys.id, client_secret: keys.secret, code: code.replace(/#_$/, ""), ...extra })}`);
    // Meta's page for this login leaves the address out, and its general page says it has to be there. So the second way is tried if the first is refused.
    const { data } = await trade({}).catch((error: SocialError) => { if (error.again) throw error; return trade({ redirect_uri: back }); });
    if (!data.access_token) throw new SocialError("Instagram didn't send a key.");
    return instagramAccounts(data.access_token, data.expires_in);
  }
  if (app === "facebook") {
    const token = `${GRAPH}/oauth/access_token`;
    const { data: short } = await ask<{ access_token: string }>(`${token}?${new URLSearchParams({ client_id: keys.id, client_secret: keys.secret, redirect_uri: back, code })}`);
    const { data: long } = await ask<{ access_token: string }>(`${token}?${new URLSearchParams({ grant_type: "fb_exchange_token", client_id: keys.id, client_secret: keys.secret, fb_exchange_token: short.access_token })}`);
    const { data: pages } = await ask<{ data: { id: string; name: string; access_token: string; followers_count?: number; picture?: { data?: { url?: string } } }[] }>(`${GRAPH}/me/accounts?fields=id,name,access_token,followers_count,picture&limit=100`, { token: long.access_token });
    if (!pages.data.length) throw new SocialError("That Facebook account doesn't manage any Pages, or none were ticked.");
    return pages.data.map((p) => ({ platform: "facebook", externalId: p.id, name: p.name, handle: "", avatar: p.picture?.data?.url ?? "", followers: p.followers_count ?? null, token: p.access_token, expiresAt: null }));
  }
  if (app === "youtube") {
    const { data } = await ask<{ access_token: string; refresh_token?: string; expires_in: number; scope?: string }>("https://oauth2.googleapis.com/token", { form: swap });
    if (data.scope && !data.scope.includes("youtube")) throw new SocialError("The box for YouTube wasn't ticked on Google's page. Connect again and tick it.");
    if (!data.refresh_token) throw new SocialError("Google didn't send a lasting key. Remove this site at myaccount.google.com/connections, then connect again.");
    return [{ ...(await youtubeProfile(data.access_token)), platform: "youtube", token: data.access_token, refresh: data.refresh_token, expiresAt: inSeconds(data.expires_in) }];
  }
  const { data } = await ask<{ access_token: string; expires_in: number }>("https://www.linkedin.com/oauth/v2/accessToken", { form: swap });
  const { data: me } = await ask<{ sub: string; name?: string; picture?: string }>("https://api.linkedin.com/v2/userinfo", { token: data.access_token });
  return [{ platform: "linkedin", externalId: me.sub, name: me.name ?? "LinkedIn", handle: "", avatar: me.picture ?? "", followers: null, token: data.access_token, expiresAt: inSeconds(data.expires_in) }];
}

type Profile = { name?: string; profile_picture_url?: string; followers_count?: number };
/** Every account that was ticked during the login: one key opens them all. Also used when the admin pastes a key made in Meta's dashboard. */
export async function instagramAccounts(token: string, expiresIn?: number): Promise<NewAccount[]> {
  const { data } = await ask<{ data?: { id: string; username: string }[] }>(`${GRAPH}/me/assigned_instagram_accounts?fields=id,username&limit=100`, { token });
  if (!data.data?.length) throw new SocialError("No Instagram account came with that login. Log in again and choose one. It has to be a Business or Creator account.");
  return Promise.all(data.data.map(async ({ id, username }): Promise<NewAccount> => {
    const me = await ask<Profile>(`${GRAPH}/${id}?fields=name,profile_picture_url,followers_count`, { token }).then((r) => r.data, (): Profile => ({}));
    return { platform: "instagram", externalId: String(id), name: me.name || username, handle: username, avatar: me.profile_picture_url ?? "", followers: me.followers_count ?? null, token, expiresAt: inSeconds(expiresIn) };
  }));
}

async function youtubeProfile(token: string) {
  const { data } = await ask<{ items?: { id: string; snippet: { title: string; customUrl?: string; thumbnails?: { default?: { url?: string } } }; statistics?: { subscriberCount?: string; hiddenSubscriberCount?: boolean } }[] }>("https://youtube.googleapis.com/youtube/v3/channels?mine=true&part=snippet,statistics", { token });
  const channel = data.items?.[0];
  if (!channel) throw new SocialError("That Google account has no YouTube channel.");
  return { externalId: channel.id, name: channel.snippet.title, handle: channel.snippet.customUrl ?? "", avatar: channel.snippet.thumbnails?.default?.url ?? "", followers: channel.statistics?.hiddenSubscriberCount ? null : Number(channel.statistics?.subscriberCount ?? 0) };
}

/** Today's follower count, or null where the platform doesn't give one. */
export async function readFollowers(a: OpenAccount): Promise<number | null> {
  const token = await freshToken(a);
  if (a.platform === "youtube") return (await youtubeProfile(token)).followers;
  if (a.platform === "facebook" || a.platform === "instagram") return (await ask<{ followers_count?: number }>(`${GRAPH}/${a.external_id}?fields=followers_count`, { token })).data.followers_count ?? null;
  return null;
}

/** A key that works now. YouTube's last an hour and are renewed here. Instagram's don't run out unless the configuration in Meta's dashboard says so. LinkedIn's do, so that account has to be connected again. */
export async function freshToken(a: OpenAccount): Promise<string> {
  if (!a.token) throw new SocialError("Connect this account again.", false, true);
  const left = a.expires_at ? new Date(a.expires_at).getTime() - Date.now() : Infinity;
  if (a.platform === "youtube" && left < 120_000) {
    const keys = await appKeys("youtube");
    if (!keys) throw new SocialError("The YouTube app's ID and secret are missing in Settings.");
    const { data } = await ask<{ access_token: string; expires_in: number }>("https://oauth2.googleapis.com/token", { form: { client_id: keys.id, client_secret: keys.secret, refresh_token: a.refresh, grant_type: "refresh_token" } });
    await saveToken(a.id, data.access_token, inSeconds(data.expires_in));
    return data.access_token;
  }
  if (left <= 0) throw new SocialError("The connection ran out. Connect this account again.", false, true);
  return a.token;
}

/* ---------- Publishing ---------- */

export type Work = { title: string; caption: string; link: string; privacy: string; media: Media[] };
export type Step = { children?: string[]; container?: string; asset?: string; sending?: boolean };
/** Either it is out, or it needs another look after `wait` seconds. */
export type Outcome = { id: string; link: string } | { wait: number; step: Step };
type Publish = (account: OpenAccount, token: string, work: Work, step: Step, save: (step: Step) => Promise<unknown>) => Promise<Outcome>;

const isVideo = (m: Media) => m.type.startsWith("video/");
const HOURS = 6 * 3600;
const withLink = (work: Work) => [work.caption, work.link && !work.caption.includes(work.link) ? work.link : ""].filter(Boolean).join("\n\n");

const instagram: Publish = async (a, token, work, step, save) => {
  const me = `${GRAPH}/${a.external_id}`;
  const make = async (body: Json) => (await ask<{ id: string }>(`${me}/media`, { token, json: body })).data.id;
  const state = async (id: string) => {
    const { data } = await ask<{ status_code: string; status?: string }>(`${GRAPH}/${id}?fields=status_code,status`, { token });
    if (data.status_code === "ERROR" || data.status_code === "EXPIRED") throw new SocialError(`Instagram couldn't use the file. ${data.status ?? ""}`.trim());
    return data.status_code;
  };
  const source = async (m: Media) => (isVideo(m) ? { video_url: await linkTo(m, HOURS) } : { image_url: await linkTo(m, HOURS) });
  if (!step.container) {
    if (work.media.length === 1) {
      const [m] = work.media as [Media];
      return { wait: isVideo(m) ? 20 : 3, step: { container: await make({ ...(await source(m)), caption: work.caption, ...(isVideo(m) && { media_type: "REELS", share_to_feed: true }) }) } };
    }
    if (!step.children) {
      const children: string[] = [];
      for (const m of work.media) children.push(await make({ ...(await source(m)), is_carousel_item: true, ...(isVideo(m) && { media_type: "VIDEO" }) }));
      return { wait: work.media.some(isVideo) ? 20 : 3, step: { children } };
    }
    for (const child of step.children) if ((await state(child)) !== "FINISHED") return { wait: 20, step };
    return { wait: 3, step: { ...step, container: await make({ media_type: "CAROUSEL", children: step.children.join(","), caption: work.caption }) } };
  }
  if ((await state(step.container)) !== "FINISHED") return { wait: 20, step };
  await save({ ...step, sending: true });
  const { data } = await ask<{ id: string }>(`${me}/media_publish`, { token, json: { creation_id: step.container } });
  const link = await ask<{ permalink?: string }>(`${GRAPH}/${data.id}?fields=permalink`, { token }).then((r) => r.data.permalink, () => undefined);
  return { id: data.id, link: link ?? `https://www.instagram.com/${a.handle}/` };
};

const facebook: Publish = async (a, token, work, step, save) => {
  const page = `${GRAPH}/${a.external_id}`, out = (id: string) => ({ id, link: `https://www.facebook.com/${id}` });
  const video = work.media.find(isVideo);
  if (video) {
    await save({ sending: true });
    return out((await ask<{ id: string }>(`${page}/videos`, { token, json: { file_url: await linkTo(video, HOURS), description: withLink(work), ...(work.title && { title: work.title }) } })).data.id);
  }
  if (work.media.length === 1) {
    await save({ sending: true });
    const { data } = await ask<{ id: string; post_id?: string }>(`${page}/photos`, { token, json: { url: await linkTo(work.media[0]!, HOURS), message: withLink(work) } });
    return out(data.post_id ?? data.id);
  }
  const photos: string[] = [];
  for (const m of work.media) photos.push((await ask<{ id: string }>(`${page}/photos`, { token, json: { url: await linkTo(m, HOURS), published: false } })).data.id);
  await save({ sending: true });
  return out((await ask<{ id: string }>(`${page}/feed`, { token, json: { message: work.caption, ...(work.link && { link: work.link }), ...(photos.length && { message: withLink(work), link: undefined, attached_media: photos.map((id) => ({ media_fbid: id })) }) } })).data.id);
};

/** Streams the file from our storage, so a big video never has to fit in memory. */
async function open(m: Media): Promise<ReadableStream<Uint8Array>> {
  const link = await linkTo(m, HOURS), reply = await fetch(link.startsWith("/") ? `http://localhost:${process.env.PORT ?? 3000}${link}` : link).catch(() => null);
  if (!reply?.ok || !reply.body) throw new SocialError("The uploaded file couldn't be read.", true);
  return reply.body;
}

const youtube: Publish = async (a, token, work, step, save) => {
  const video = work.media.find(isVideo)!, clean = (text: string) => text.replace(/[<>]/g, "");
  const { headers } = await ask("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    token, headers: { "X-Upload-Content-Length": String(video.size), "X-Upload-Content-Type": video.type },
    json: { snippet: { title: clean(work.title || work.caption.split("\n")[0] || "Video").slice(0, 100), description: clean(withLink(work)).slice(0, 5000), categoryId: "27" }, status: { privacyStatus: work.privacy, selfDeclaredMadeForKids: false } },
  });
  const session = headers.get("location");
  if (!session) throw new SocialError("YouTube didn't start the upload.", true);
  const body = await open(video);
  await save({ ...step, sending: true });
  const reply = await fetch(session, { method: "PUT", headers: { "Content-Type": video.type, "Content-Length": String(video.size) }, body, duplex: "half", signal: AbortSignal.timeout(270_000) } as RequestInit & { duplex: "half" });
  const data = (await reply.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
  if (!reply.ok || !data.id) throw new SocialError(data.error?.message ?? `YouTube replied with error ${reply.status}.`);
  return { id: data.id, link: `https://youtu.be/${data.id}` };
};

const linkedin: Publish = async (a, token, work, step, save) => {
  const api = "https://api.linkedin.com/rest", owner = `urn:li:person:${a.external_id}`, headers = { "Linkedin-Version": LINKEDIN, "X-Restli-Protocol-Version": "2.0.0" };
  const put = async (url: string, body: BodyInit, size: number, signed: boolean) => {
    const reply = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/octet-stream", "Content-Length": String(size), ...(signed && { Authorization: `Bearer ${token}` }) }, body, signal: AbortSignal.timeout(120_000), ...(body instanceof ReadableStream && { duplex: "half" }) } as RequestInit);
    if (!reply.ok) throw new SocialError(`LinkedIn refused the file (error ${reply.status}).`, reply.status >= 500);
    return reply.headers.get("etag") ?? "";
  };
  const video = work.media.find(isVideo);
  let content: Json | undefined;
  if (video && !step.asset) {
    const { data: { value } } = await ask<{ value: { video: string; uploadToken: string; uploadInstructions: { uploadUrl: string; firstByte: number; lastByte: number }[] } }>(`${api}/videos?action=initializeUpload`, { token, headers, json: { initializeUploadRequest: { owner, fileSizeBytes: video.size, uploadCaptions: false, uploadThumbnail: false } } });
    const file = new Uint8Array(await new Response(await open(video)).arrayBuffer()), tags: string[] = []; // 50 MB at most
    for (const part of value.uploadInstructions) tags.push(await put(part.uploadUrl, file.slice(part.firstByte, part.lastByte + 1), part.lastByte + 1 - part.firstByte, false));
    await ask(`${api}/videos?action=finalizeUpload`, { token, headers, json: { finalizeUploadRequest: { video: value.video, uploadToken: value.uploadToken, uploadedPartIds: tags } } });
    return { wait: 30, step: { asset: value.video } };
  }
  if (video) {
    // Some apps may upload but not look at the result. Then we wait, and let the post itself say if it's too early.
    const status = await ask<{ status: string }>(`${api}/videos/${encodeURIComponent(step.asset!)}`, { token, headers }).then((r) => r.data.status, () => "AVAILABLE");
    if (status === "PROCESSING_FAILED") throw new SocialError("LinkedIn couldn't use the video.");
    if (status !== "AVAILABLE") return { wait: 20, step };
    content = { media: { id: step.asset, title: (work.title || video.name).slice(0, 200) } };
  } else if (work.media.length) {
    const ids: string[] = [];
    for (const m of work.media) {
      const { data: { value } } = await ask<{ value: { uploadUrl: string; image: string } }>(`${api}/images?action=initializeUpload`, { token, headers, json: { initializeUploadRequest: { owner } } });
      await put(value.uploadUrl, await open(m), m.size, true);
      ids.push(value.image);
    }
    content = ids.length === 1 ? { media: { id: ids[0] } } : { multiImage: { images: ids.map((id) => ({ id })) } };
  }
  await save({ ...step, sending: true });
  const { headers: sent } = await ask(`${api}/posts`, {
    token, headers,
    // These characters mean something in LinkedIn's own markup, so they need a backslash to show as typed. # stays, for hashtags.
    json: { author: owner, commentary: withLink(work).replace(/[\\|{}@[\]()<>*_~]/g, "\\$&"), visibility: "PUBLIC", distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] }, lifecycleState: "PUBLISHED", isReshareDisabledByAuthor: false, ...(content && { content }) },
  });
  const id = sent.get("x-restli-id") ?? "";
  return { id, link: id ? `https://www.linkedin.com/feed/update/${id}/` : "https://www.linkedin.com/in/me/recent-activity/all/" };
};

const PUBLISH = { instagram, facebook, youtube, linkedin };
export async function publish(a: OpenAccount, work: Work, step: Step, save: (step: Step) => Promise<unknown>): Promise<Outcome> {
  return PUBLISH[a.platform](a, await freshToken(a), work, step, save);
}

/* ---------- Instagram comments and messages ---------- */

export type Comment = { id: string; text: string; username: string; from: string; at: Date; media: string };
export type InstagramPost = { id: string; caption: string; kind: string; picture: string; permalink: string; at: string; comments: number };

export async function instagramPosts(a: OpenAccount, limit: number): Promise<InstagramPost[]> {
  const { data } = await ask<{ data: { id: string; caption?: string; media_type: string; media_url?: string; thumbnail_url?: string; permalink: string; timestamp: string; comments_count?: number }[] }>(
    `${GRAPH}/${a.external_id}/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,comments_count&limit=${limit}`, { token: await freshToken(a) });
  return data.data.map((m) => ({ id: m.id, caption: (m.caption ?? "").slice(0, 160), kind: m.media_type, picture: m.thumbnail_url ?? (m.media_type === "VIDEO" ? "" : m.media_url ?? ""), permalink: m.permalink, at: m.timestamp, comments: m.comments_count ?? 0 }));
}

export async function instagramComments(a: OpenAccount, media: string): Promise<Comment[]> {
  const { data } = await ask<{ data: { id: string; text?: string; username?: string; from?: { id?: string; username?: string }; timestamp: string }[] }>(
    `${GRAPH}/${media}/comments?fields=id,text,username,from,timestamp&limit=50`, { token: await freshToken(a) });
  return data.data.map((c) => ({ id: c.id, text: c.text ?? "", username: c.username ?? c.from?.username ?? "", from: c.from?.id ?? "", at: new Date(c.timestamp), media }));
}

/** A live video that is on right now, if Instagram lets this app see it. */
export const instagramLive = async (a: OpenAccount): Promise<string[]> =>
  ask<{ data?: { id: string }[] }>(`${GRAPH}/${a.external_id}/live_media?fields=id`, { token: await freshToken(a) }).then(({ data }) => (data.data ?? []).map((m) => m.id), () => []);

/** `kind` is how the message came in: written to us, as a reply to a story, or with a post or reel in it. */
export type Message = { id: string; from: string; username: string; text: string; at: Date; kind: "dm" | "story" | "share" | "other" };
type Talk = { data?: { updated_time?: string; messages?: { data?: { id: string; created_time: string; from?: { id?: string; username?: string }; message?: string; story?: { mention?: unknown; reply_to?: unknown }; shares?: { data?: unknown[] } }[] } }[] };

/** What people wrote to the account in the last day, oldest first. */
export async function instagramMessages(a: OpenAccount): Promise<Message[]> {
  const token = await freshToken(a), read = (extra: string) => ask<Talk>(`${GRAPH}/${a.external_id}/conversations?limit=25&fields=${encodeURIComponent(`updated_time,messages.limit(6){id,created_time,from,message${extra}}`)}`, { token });
  // The story and the shared post aren't in every version of Instagram's answer. Without them, the plain messages still come.
  const { data } = await read(",story,shares").catch((error: SocialError) => { if (error.again || error.account) throw error; return read(""); });
  return (data.data ?? []).flatMap((t) => t.messages?.data ?? []).map((m): Message => ({ id: m.id, from: m.from?.id ?? "", username: m.from?.username ?? "", text: m.message ?? "", at: new Date(m.created_time), kind: m.story ? (m.story.mention ? "other" : "story") : m.shares?.data?.length ? "share" : "dm" }))
    .filter((m) => m.from && m.from !== a.external_id && m.username !== a.handle && Date.now() - m.at.getTime() < 86_400_000).sort((x, y) => x.at.getTime() - y.at.getTime());
}

/** Instagram only tells us this about people who have written to the account. */
export const instagramPerson = async (a: OpenAccount, id: string): Promise<{ username?: string; is_user_follow_business?: boolean }> =>
  ask<{ username?: string; is_user_follow_business?: boolean }>(`${GRAPH}/${id}?fields=username,is_user_follow_business`, { token: await freshToken(a) }).then((r) => r.data, () => ({}));

/** A button opens a link, or answers us when it has none. */
export type DmButton = { label: string; url?: string };
/** Sends one private message, and returns who it went to. For a comment, Instagram allows one message within 7 days. After that, only people who wrote back in the last 24 hours. */
export async function directMessage(a: OpenAccount, to: { comment_id: string } | { id: string }, text: string, buttons: DmButton[]): Promise<string> {
  const url = `${GRAPH}/${a.external_id}/messages`, token = await freshToken(a);
  const go = async (message: Json) => (await ask<{ recipient_id?: string }>(url, { token, json: { recipient: to, message } })).data.recipient_id ?? "";
  if (buttons.length && text.length <= 640) {
    try {
      return await go({ attachment: { type: "template", payload: { template_type: "button", text, buttons: buttons.slice(0, 3).map((b) => (b.url ? { type: "web_url", url: b.url, title: b.label } : { type: "postback", title: b.label, payload: "next" })) } } });
    } catch (error) {
      // Buttons aren't promised for every kind of message. If Instagram says no to them, nothing was sent, so send it as text.
      if (!(error instanceof SocialError) || error.again || error.account) throw error;
    }
  }
  return go({ text: [text, ...buttons.map((b) => (b.url ? `${b.label}: ${b.url}` : `Reply “${b.label}” to go on.`))].join("\n\n") });
}
export const publicReply = async (a: OpenAccount, commentId: string, message: string) => ask(`${GRAPH}/${commentId}/replies`, { token: await freshToken(a), json: { message } });

/** Asks Instagram to tell us about messages and comments the moment they come. Comments need Meta's approval of the app, so if all of them together are refused, only messages are asked for. A failure is fine: we also look for ourselves. */
export const subscribe = async (externalId: string, token: string): Promise<boolean> => {
  for (const fields of ["comments,live_comments,messages,messaging_postbacks", "messages,messaging_postbacks"])
    if (await ask(`${GRAPH}/${externalId}/subscribed_apps?subscribed_fields=${fields}`, { method: "POST", token }).then(() => true, () => false)) return true;
  return false;
};
