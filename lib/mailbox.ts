/* Reads and sends mail through a connected mailbox, for the admin's Inbox. */
import "server-only";
import { ImapFlow, type FetchMessageObject } from "imapflow";
import { simpleParser } from "mailparser";
import { createTransport } from "nodemailer";
import { appKeys } from "./apps.ts";
import { query } from "./db.ts";
import { seal, unseal } from "./seal.ts";

/** Mail stays where it is: the site reads it when the admin opens the inbox, and keeps no copy. */
export const MAIL_HOSTS = {
  gmail: { name: "Gmail", imap: "imap.gmail.com", smtp: "smtp.gmail.com", port: 465 },
  yahoo: { name: "Yahoo", imap: "imap.mail.yahoo.com", smtp: "smtp.mail.yahoo.com", port: 465 },
  zoho: { name: "Zoho (India)", imap: "imap.zoho.in", smtp: "smtp.zoho.in", port: 465 },
  hostinger: { name: "Hostinger", imap: "imap.hostinger.com", smtp: "smtp.hostinger.com", port: 465 },
  other: { name: "Another provider", imap: "", smtp: "", port: 465 },
} as const;

type Servers = { imap: string; smtp: string; port: number };
type Row = { id: string; address: string; kind: "password" | "outlook"; settings: Partial<Servers>; secret: string; sends: boolean };
export type Mailbox = Pick<Row, "id" | "address" | "kind" | "sends">;
export const listMailboxes = () => query<Mailbox>("select id, address, kind, sends from mailboxes order by created_at");
const find = async (id: string) => (await query<Row>("select id, address, kind, settings, secret, sends from mailboxes where id = $1", [id]))[0];

export class MailProblem extends Error {}
const OUTLOOK: Servers = { imap: "outlook.office365.com", smtp: "smtp-mail.outlook.com", port: 587 };
const MICROSOFT = "https://login.microsoftonline.com/common/oauth2/v2.0";
export const OUTLOOK_SCOPE = "offline_access openid email https://outlook.office.com/IMAP.AccessAsUser.All https://outlook.office.com/SMTP.Send";
export const outlookLink = (clientId: string, back: string, state: string) => `${MICROSOFT}/authorize?${new URLSearchParams({ client_id: clientId, response_type: "code", redirect_uri: back, scope: OUTLOOK_SCOPE, prompt: "select_account", state })}`;

async function microsoft(form: Record<string, string>) {
  const keys = await appKeys("outlook");
  if (!keys) throw new MailProblem("The Outlook app's ID and secret are missing in Settings.");
  const reply = await fetch(`${MICROSOFT}/token`, { method: "POST", body: new URLSearchParams({ client_id: keys.id, client_secret: keys.secret, scope: OUTLOOK_SCOPE, ...form }), signal: AbortSignal.timeout(15_000) });
  const data = (await reply.json()) as { access_token?: string; refresh_token?: string; id_token?: string };
  if (!data.access_token) throw new MailProblem("Microsoft ended this connection. Connect the mailbox again.");
  return data as { access_token: string; refresh_token?: string; id_token?: string };
}
export async function finishOutlook(code: string, back: string, owner: boolean): Promise<string> {
  const data = await microsoft({ grant_type: "authorization_code", code, redirect_uri: back });
  // Straight from Microsoft over HTTPS, so the address in it can be trusted.
  const about = JSON.parse(Buffer.from((data.id_token ?? "").split(".")[1] ?? "e30", "base64url").toString()) as { email?: string; preferred_username?: string };
  const address = (about.email ?? about.preferred_username ?? "").toLowerCase();
  if (!address || !data.refresh_token) throw new MailProblem("Microsoft didn't say which mailbox this is.");
  await saveMailbox(address, "outlook", {}, data.refresh_token, owner);
  return address;
}

const OWNERS = "This mailbox sends the site's sign-in codes, so only the owner can open or change it.";
/** Only the owner's first mailbox starts sending for the site, and only the owner can replace the one that does. It carries everyone's sign-in codes. */
async function saveMailbox(address: string, kind: Row["kind"], settings: Partial<Servers>, secret: string, owner: boolean) {
  const saved = await query("insert into mailboxes (address, kind, settings, secret, sends) values ($1,$2,$3::jsonb,$4, $5 and not exists (select 1 from mailboxes where sends)) on conflict (address) do update set kind = excluded.kind, settings = excluded.settings, secret = excluded.secret where $5 or not mailboxes.sends returning id",
    [address, kind, JSON.stringify(settings), seal(secret), owner]);
  if (!saved.length) throw new MailProblem(OWNERS);
}
/** Stops a team member from reading or removing the mailbox that holds sign-in codes. */
export async function guardMailbox(id: string, owner: boolean) {
  if (!owner && (await query("select 1 from mailboxes where id = $1 and sends", [id])).length) throw new MailProblem(OWNERS);
}
export const removeMailbox = async (id: string) => (await query<{ address: string }>("delete from mailboxes where id = $1 returning address", [id]))[0];
/** The mailbox that sends receipts and sign-in codes. Only one can. */
export const setSender = (id: string) => query("update mailboxes set sends = (id = $1)", [id]);

type Login = Servers & { user: string; pass?: string; accessToken?: string };
async function loginOf(row: Row): Promise<Login> {
  const secret = unseal(row.secret);
  if (!secret) throw new MailProblem("Connect this mailbox again.");
  if (row.kind === "password") return { imap: row.settings.imap!, smtp: row.settings.smtp!, port: row.settings.port ?? 465, user: row.address, pass: secret };
  const data = await microsoft({ grant_type: "refresh_token", refresh_token: secret });
  if (data.refresh_token) await query("update mailboxes set secret = $2 where id = $1", [row.id, seal(data.refresh_token)]);
  return { ...OUTLOOK, user: row.address, accessToken: data.access_token };
}

/** A test mail server on your own computer has no certificate. Every real one must have. */
const isTest = (host: string) => !process.env.VERCEL && host.startsWith("localhost:");
async function withMail<T>(login: Login, run: (client: ImapFlow) => Promise<T>): Promise<T> {
  const test = isTest(login.imap);
  const client = new ImapFlow({ host: test ? "localhost" : login.imap, port: test ? Number(login.imap.split(":")[1]) : 993, secure: !test, auth: { user: login.user, ...(login.accessToken ? { accessToken: login.accessToken } : { pass: login.pass }) }, logger: false, connectionTimeout: 12_000, greetingTimeout: 12_000, socketTimeout: 30_000 });
  client.on("error", () => {});
  try {
    await client.connect();
  } catch (error) {
    const wrong = (error as { authenticationFailed?: boolean }).authenticationFailed;
    throw new MailProblem(wrong ? "The mail provider refused the sign-in. Gmail and Yahoo need an app password, not your usual one." : `${login.imap} didn't answer. Check the server name.`);
  }
  try { return await run(client); } finally { await client.logout().catch(() => client.close()); }
}
const transport = (login: Login) => {
  const test = isTest(login.smtp);
  return createTransport({ host: test ? "localhost" : login.smtp, port: test ? Number(login.smtp.split(":")[1]) : login.port, secure: !test && login.port === 465, requireTLS: !test && login.port !== 465, connectionTimeout: 12_000, greetingTimeout: 12_000, socketTimeout: 30_000,
    auth: login.accessToken ? { type: "OAuth2", user: login.user, accessToken: login.accessToken } : { user: login.user, pass: login.pass! } });
};

/** Saves nothing unless both reading and sending work. */
export async function connectMailbox(address: string, password: string, servers: Servers, owner: boolean) {
  const login = { ...servers, user: address, pass: password };
  await withMail(login, async () => {});
  await transport(login).verify().catch(() => { throw new MailProblem(`Reading works, but ${servers.smtp} refused to send. Check the outgoing server.`); });
  await saveMailbox(address, "password", servers, password, owner);
}

export type Letter = { uid: number; from: string; address: string; subject: string; at: string; seen: boolean };
export type Folder = { path: string; name: string };
const person = (m: FetchMessageObject): Letter => {
  const from = m.envelope?.from?.[0];
  return { uid: m.uid, from: from?.name || from?.address || "Unknown sender", address: from?.address ?? "", subject: m.envelope?.subject || "(no subject)", at: new Date(m.envelope?.date ?? m.internalDate ?? Date.now()).toISOString(), seen: m.flags?.has("\\Seen") ?? false };
};
const need = async (id: string) => { const row = await find(id); if (!row) throw new MailProblem("That mailbox isn't connected any more."); return loginOf(row); };

const PAGE = 40;
export const readInbox = async (id: string, folder: string, search: string) =>
  withMail(await need(id), async (client) => {
    const folders = (await client.list()).filter((f) => !f.flags.has("\\Noselect")).map((f) => ({ path: f.path, name: f.specialUse === "\\Inbox" ? "Inbox" : f.name })).slice(0, 40);
    const lock = await client.getMailboxLock(folders.some((f) => f.path === folder) ? folder : "INBOX", { readOnly: true });
    try {
      const total = client.mailbox ? client.mailbox.exists : 0, letters: Letter[] = [], want = { uid: true, envelope: true, flags: true, internalDate: true } as const;
      if (search) {
        const found = ((await client.search({ or: [{ from: search }, { subject: search }, { body: search }] }, { uid: true })) || []).slice(-PAGE);
        if (found.length) for await (const m of client.fetch(found, want, { uid: true })) letters.push(person(m));
      } else if (total) for await (const m of client.fetch(`${Math.max(1, total - PAGE + 1)}:*`, want)) letters.push(person(m));
      return { folders, letters: letters.sort((a, b) => b.at.localeCompare(a.at)), total };
    } finally { lock.release(); }
  });

export type OpenLetter = Letter & { to: string; text: string; html: string; messageId: string; references: string[]; files: { name: string; size: number }[]; cut: boolean };
const MAX_LETTER = 12 * 1024 * 1024;
async function parse(client: ImapFlow, uid: number) {
  const m = await client.fetchOne(String(uid), { uid: true, envelope: true, flags: true, source: { maxLength: MAX_LETTER } }, { uid: true });
  if (!m || !m.source) throw new MailProblem("That message isn't there any more.");
  return { m, mail: await simpleParser(m.source), cut: m.source.length >= MAX_LETTER };
}
export const readLetter = async (id: string, folder: string, uid: number): Promise<OpenLetter> =>
  withMail(await need(id), async (client) => {
    const lock = await client.getMailboxLock(folder);
    try {
      const { m, mail, cut } = await parse(client, uid);
      await client.messageFlagsAdd(String(uid), ["\\Seen"], { uid: true });
      const to = [mail.to ?? []].flat().map((t) => t.text).join(", "), references = [mail.references ?? []].flat();
      return { ...person(m), cut, seen: true, to, text: mail.text ?? "", html: mail.html || "", messageId: mail.messageId ?? "", references, files: mail.attachments.filter((f) => !f.related).map((f) => ({ name: f.filename ?? "file", size: f.size })) };
    } finally { lock.release(); }
  });
export const readAttachment = async (id: string, folder: string, uid: number, index: number) =>
  withMail(await need(id), async (client) => {
    const lock = await client.getMailboxLock(folder, { readOnly: true });
    try { return (await parse(client, uid)).mail.attachments.filter((f) => !f.related)[index] ?? null; } finally { lock.release(); }
  });
export const markLetter = async (id: string, folder: string, uid: number, act: "unread" | "trash") =>
  withMail(await need(id), async (client) => {
    const trash = act === "trash" ? (await client.list()).find((f) => f.specialUse === "\\Trash")?.path : "";
    if (trash === undefined) throw new MailProblem("This mailbox has no bin to move it to.");
    const lock = await client.getMailboxLock(folder);
    try { if (act === "trash") await client.messageMove(String(uid), trash, { uid: true }); else await client.messageFlagsRemove(String(uid), ["\\Seen"], { uid: true }); } finally { lock.release(); }
  });

export async function sendFrom(id: string, letter: { to: string; subject: string; text: string; inReplyTo?: string; references?: string[] }) {
  const login = await need(id);
  await transport(login).sendMail({ from: login.user, ...letter }).catch((error: Error) => { throw new MailProblem(`It wasn't sent: ${error.message.slice(0, 160)}`); });
}

/** Null when no mailbox is set to send for the site. */
export async function siteSender(): Promise<((to: string, subject: string, text: string) => Promise<void>) | null> {
  const [row] = await query<Row>("select id, address, kind, settings, secret, sends from mailboxes where sends");
  if (!row) return null;
  return async (to, subject, text) => { await transport(await loginOf(row)).sendMail({ from: { name: "Mortal Tech School", address: row.address }, to, subject, text }); };
}
export const hasSender = async () => (await query("select 1 from mailboxes where sends")).length > 0;
