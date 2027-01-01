/* Turns an error into a page people can read. */
import "server-only";

/** Someone who clicked a link should get a page they can read, not JSON. Anything that worked is passed through. */
export async function page(request: Request, reply: Response): Promise<Response> {
  if (reply.status < 400 || !request.headers.get("accept")?.includes("text/html")) return reply;
  const { message } = (await reply.json()) as { message: string };
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Mortal Tech School</title><body style="background:#050507;color:#f4f6f5;font:16px/1.6 system-ui;padding:3rem 1.5rem"><p>${message}</p><p><a style="color:#00ff85" href="/dashboard">Back to my learning</a></p>`,
    { status: reply.status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );
}
