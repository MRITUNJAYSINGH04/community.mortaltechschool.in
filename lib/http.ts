/* What every API route starts with: `answer` catches mistakes, `read` checks what came in, and `requireAdmin` or `requireViewer` checks who is asking. */
import "server-only";
import { cookies } from "next/headers";
import { after } from "next/server";
import { cache } from "react";
import { z } from "zod";
import { DatabaseDown } from "./db.ts";
import { currentAdmin, mayOpen } from "./admin.ts";
import { isPhoneEmail } from "./phone.ts";
import { Problem } from "./problem.ts";
import { SECTIONS, type Admin, type Section } from "./sections.ts";
import { readStudentToken, STUDENT_COOKIE, type Viewer } from "./session.ts";
import { sheetReady, syncSheet } from "./sheet.ts";
import { stillSignedIn } from "./users.ts";

export { Problem };

export const email = z.string().trim().toLowerCase().max(200).pipe(z.email("Enter a valid email address.")).refine((v) => !isPhoneEmail(v), "Enter a valid email address.");

/** Stops other websites from using a visitor's cookies against our API. */
function checkOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (request.method === "GET" || origin === null) return;
  if (!URL.canParse(origin) || new URL(origin).host !== request.headers.get("host")) throw new Problem(403, "This request came from another site.");
}

/** Sends any change this request made to the Google Sheet, once the visitor has their answer. */
export function sendToSheet() {
  after(async () => { if (await sheetReady()) await syncSheet(); });
}

/** Runs a handler and turns any failure into a clean JSON reply. Unexpected errors are logged, never shown. */
export async function answer(request: Request, run: () => Promise<Response>): Promise<Response> {
  try {
    checkOrigin(request);
    const reply = await run();
    if (request.method !== "GET" && reply.ok) sendToSheet();
    return reply;
  } catch (error) {
    if (error instanceof Problem) return Response.json({ message: error.message, ...error.extra }, { status: error.status, headers: { "Cache-Control": "no-store" } });
    if (error instanceof z.ZodError) return Response.json({ message: "That address isn't right. Reload the page and try again." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    if (error instanceof DatabaseDown) return Response.json({ message: "We can't save anything right now. Try again in a few minutes." }, { status: 503, headers: { "Retry-After": "120", "Cache-Control": "no-store" } });
    console.error(request.method, new URL(request.url).pathname, error);
    return Response.json({ message: "Something went wrong on our side. Please try again." }, { status: 500 });
  }
}

export async function read<T>(request: Request, shape: z.ZodType<T>, most = 1_000_000): Promise<T> {
  if (Number(request.headers.get("content-length")) > most) throw new Problem(413, "That's too much data for one request.");
  const result = shape.safeParse(await request.json().catch(() => null));
  if (result.success) return result.data;
  const issue = result.error.issues[0]!;
  throw new Problem(400, issue.message, { field: issue.path.join(".") });
}

export async function requireAdmin(section: Section | "any" | "owner" = "owner"): Promise<Admin> {
  const admin = await currentAdmin();
  if (!admin) throw new Problem(401, "Sign in to the admin panel again.");
  if (!mayOpen(admin, section)) throw new Problem(403, section === "owner" ? "Only the owner can do this." : `Your admin account can't open "${SECTIONS[section as Section]}". Ask the owner.`);
  return admin;
}

/** The signed-in student. Asked once for each page or request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const found = await readStudentToken((await cookies()).get(STUDENT_COOKIE)?.value);
  return found && (await stillSignedIn(found.email, found.since)) ? { email: found.email, orderId: found.orderId } : null;
});

export async function requireViewer() {
  const viewer = await getViewer();
  if (!viewer) throw new Problem(401, "Sign in to open your courses.");
  return viewer;
}

/** Vercel sets these headers itself, so a visitor cannot fake them there. */
export const clientIp = ({ headers }: { headers: Headers }) => home(
  headers.get("x-vercel-forwarded-for") ?? headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local");
/** One home gets billions of IPv6 addresses, so they count as one visitor. */
export function home(ip: string): string {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [start = "", end = ""] = ip.split("::"), a = start.split(":").filter(Boolean), b = end.split(":").filter(Boolean);
  const all = ip.includes("::") ? [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b] : a;
  return `${all.slice(0, 4).join(":")}::`;
}

export const uuid = z.uuid("That item was not found.");
