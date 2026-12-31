import { answer, requireAdmin } from "@/lib/http";
import { listLeads } from "@/lib/store";

/** A leading =, +, - or @ would run as a formula in a spreadsheet, so it is made plain text. */
const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`;

export const GET = (request: Request) =>
  answer(request, async () => {
    await requireAdmin();
    const rows = (await listLeads()).map((l) => [l.email, l.interest, new Date(l.created_at).toISOString()].map(cell).join(","));
    return new Response(["email,interest,signed_up", ...rows].join("\r\n"), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="sign-ups.csv"', "Cache-Control": "no-store" },
    });
  });
