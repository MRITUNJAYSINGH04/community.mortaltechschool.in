import { answer } from "@/lib/http";
import { mailReady } from "@/lib/mail";
import { getProviders } from "@/lib/supabase";

/** Which ways of signing in work right now, for the sign-in window on a course page. */
export const GET = (request: Request) => answer(request, async () => { const [providers, codes] = await Promise.all([getProviders(), mailReady()]); return Response.json({ providers, codes }); });
