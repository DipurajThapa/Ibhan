// Office hours shown on the site: Monday to Saturday, 9:30 am to 6:30 pm IST.
const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const IST_OFFSET_MS = 330 * MINUTE_MS;
const OPEN_MS = (9 * 60 + 30) * MINUTE_MS;
const CLOSE_MS = (18 * 60 + 30) * MINUTE_MS;
const SUNDAY = 0;

/**
 * Deadline counted in office time. Under 24 hours means working hours; each 24
 * hours means one full working day.
 */
// ponytail: public holidays are not skipped; add a holiday list here if they matter.
export function addWorkingHoursIso(baseDate: Date, hours: number): string {
  const dayLength = CLOSE_MS - OPEN_MS;
  let remaining = hours >= 24 ? (hours / 24) * dayLength : hours * 60 * MINUTE_MS;
  // India has no daylight saving, so shifted UTC fields read as local time.
  let local = baseDate.getTime() + IST_OFFSET_MS;

  while (true) {
    const midnight = Math.floor(local / DAY_MS) * DAY_MS;
    const start = Math.max(local, midnight + OPEN_MS);
    const available = midnight + CLOSE_MS - start;
    const isWorkingDay = new Date(midnight).getUTCDay() !== SUNDAY;
    if (isWorkingDay && available > 0) {
      if (remaining <= available) {
        return new Date(start + remaining - IST_OFFSET_MS).toISOString();
      }
      remaining -= available;
    }
    local = midnight + DAY_MS;
  }
}
