import { MESSAGE_CSV_COLUMNS, toCsv } from "@/lib/csv";
import { instrument } from "@/lib/http";
import { exportMessages, type MessageStatusFilter } from "@/lib/messages";
import { parseListQuery } from "@/lib/query";

export const dynamic = "force-dynamic";

/**
 * GET /api/messages/export.csv?q=&status=
 * Downloads the journal (capped at 10 000 rows) as UTF-8 CSV with a BOM for Excel.
 * Same filters as the UI table; formula-like cells are neutralised.
 */
export async function GET(request: Request): Promise<Response> {
  return instrument(request, "/api/messages/export.csv", async () => {
    const url = new URL(request.url);
    const query = parseListQuery(Object.fromEntries(url.searchParams));
    const rows = exportMessages({
      q: query.q,
      status: query.status as MessageStatusFilter | undefined,
      campaignId: query.campaign,
    });
    const csv = `\uFEFF${toCsv(rows, MESSAGE_CSV_COLUMNS)}`;
    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="mailer-journal-${stamp}.csv"`,
        "Cache-Control": "no-store",
        "X-Export-Rows": String(rows.length),
      },
    });
  });
}
