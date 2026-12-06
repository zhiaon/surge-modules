/**
 * Daily buckets for the usage chart.
 *
 * The Worker only returns days that have data, so a young site would draw two
 * or three bars and look broken. This fills the missing days with zeros so the
 * chart always spans the same window — an empty bar is information too.
 */

export interface UsagePoint {
  day: string;
  visit: number;
  install: number;
}

/** YYYY-MM-DD, in local time (the Worker buckets by UTC day). */
function isoDay(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Exactly `length` points, oldest first, ending on `endDay`.
 * Days the server did not report are zero-filled rather than dropped.
 */
export function fillDays(
  series: UsagePoint[],
  length = 14,
  endDay: Date = new Date(),
): UsagePoint[] {
  const byDay = new Map(series.map((row) => [row.day, row]));
  const out: UsagePoint[] = [];
  for (let i = length - 1; i >= 0; i -= 1) {
    const cursor = new Date(endDay.getFullYear(), endDay.getMonth(), endDay.getDate());
    cursor.setDate(cursor.getDate() - i);
    const key = isoDay(cursor);
    const row = byDay.get(key);
    out.push({
      day: key,
      visit: Number(row?.visit) || 0,
      install: Number(row?.install) || 0,
    });
  }
  return out;
}

/** Largest single value across both series, never below 1 (no divide by zero). */
export function peakOf(days: UsagePoint[]): number {
  return Math.max(1, ...days.map((d) => Math.max(d.visit, d.install)));
}
