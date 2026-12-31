import { notices } from "@/lib/pulse";
import { getCatalog, getPulse } from "@/lib/region";

/** What the small notices in the corner say. Public, so it holds nothing that says who did something. */
export async function GET() {
  const [events, products] = await Promise.all([getPulse(), getCatalog()]);
  return Response.json({ notices: notices(events, products) }, { headers: { "Cache-Control": "public, max-age=60" } });
}
