const FORMULA_START = /^[=+\-@\t\r]/;
const PHONE_LIKE = /^\+?[\d\s()-]+$/;

/** Quotes a CSV cell and stops spreadsheets running visitor text as a formula. */
function csvCell(value: string): string {
  const safe =
    FORMULA_START.test(value) && !PHONE_LIKE.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** A CSV download. The leading mark tells Excel to read Bengali names correctly. */
export function csvResponse(rows: unknown[][], fileName: string): Response {
  const lines = rows.map((row) =>
    row.map((value) => csvCell(String(value || ""))).join(",")
  );
  return new Response(`\uFEFF${lines.join("\r\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
