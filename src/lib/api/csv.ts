const FORMULA_START = /^[=+\-@\t\r]/;
const PHONE_LIKE = /^\+?[\d\s()-]+$/;

/** Quotes a CSV cell and stops spreadsheets running visitor text as a formula. */
export function csvCell(value: string): string {
  const safe =
    FORMULA_START.test(value) && !PHONE_LIKE.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}
