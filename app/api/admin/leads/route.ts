/* Downloads the emails on the waitlists as a CSV file. */
import { answer, requireAdmin } from "@/lib/http";
import { listLeads, listMembers } from "@/lib/store";

/** A leading =, +, - or @ would run as a formula in a spreadsheet, so it is made plain text. */
const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`;

export const GET = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("people");
    const community = new URL(request.url).searchParams.get("list") === "community";
    const rows = community ? (await listMembers()).map((m) => [m.name, m.email, m.phone, m.profession, m.category, new Date(m.created_at).toISOString()]) : (await listLeads()).map((l) => [l.email, l.interest, new Date(l.created_at).toISOString()]);
    return new Response([community ? "name,email,phone,profession,field,joined" : "email,interest,signed_up", ...rows.map((r) => r.map(cell).join(","))].join("\r\n"), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${community ? "community" : "sign-ups"}.csv"`, "Cache-Control": "no-store" },
    });
  });
