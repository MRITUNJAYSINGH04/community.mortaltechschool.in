/* Keeps the ID and secret of a developer app (Meta, Google, LinkedIn, Microsoft). */
import { z } from "zod";
import { APPS, isApp, readLoginUrl } from "@/lib/apps";
import { backTo, originOf } from "@/lib/connect";
import { connectTelegram, forgetTelegram, TelegramError } from "@/lib/telegram";
import { answer, Problem, read, requireAdmin } from "@/lib/http";
import { dropSetting, saveSetting } from "@/lib/settings";
import { log } from "@/lib/store";
import { startClock } from "@/lib/worker";

const text = z.string().trim().min(6, "Paste both values.").max(2000).regex(/^\S+$/, "There is a space in one of the values. Copy it again.");
const Body = z.union([z.object({ app: z.string().refine(isApp), id: text, secret: text }), z.object({ telegram: text }), z.object({ clock: z.literal(true) })]);

/** Saves the keys of a developer app. The secret is sealed first and is never shown again. */
export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("owner");
    const body = await read(request, Body);
    if ("clock" in body) {
      if (!(await startClock())) throw new Problem(502, "This database can't run a clock. Posts still go out when someone opens the admin panel, and once a day.");
      await log("Started the minute clock", "");
    } else if ("telegram" in body) {
      const name = await connectTelegram(body.telegram).catch((error: Error) => { throw new Problem(422, error instanceof TelegramError ? error.message : "Telegram didn't answer. Try again."); });
      await log(`Connected the Telegram bot @${name}`, "");
    } else {
      const login = body.app === "instagram" ? readLoginUrl(body.id) : null, back = backTo("instagram", originOf(request));
      if (body.app === "instagram" && !login) throw new Problem(422, "Paste the whole Login URL from Meta. It starts with https://www.facebook.com and has config_id in it.");
      if (login?.back && login.back !== back) throw new Problem(422, `In Meta, the Redirect URL has to be exactly ${back}. Change it there, press Save, and copy the Login URL again.`);
      await saveSetting(`app_${body.app}`, login ? { id: login.id, config: login.config } : { id: body.id }, body.secret);
      await log(`Saved the keys for ${APPS[body.app as keyof typeof APPS].name}`, "");
    }
    return Response.json({ ok: true });
  });

export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("owner");
    const { app } = await read(request, z.object({ app: z.string().refine((v) => isApp(v) || v === "telegram") }));
    await (app === "telegram" ? forgetTelegram() : dropSetting(`app_${app}`));
    await log(`Removed the keys for ${app}`, "");
    return Response.json({ ok: true });
  });
