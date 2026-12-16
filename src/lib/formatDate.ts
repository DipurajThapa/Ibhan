/** Dates as people in India read them, wherever the server or reader is. */
export function formatIndiaDate(
  iso: string,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
  }
): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", ...options });
}
