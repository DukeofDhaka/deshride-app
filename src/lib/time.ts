// DeshRide operates on Bangladesh's calendar, independent of the device zone.
// Future Bangladesh departures are entered at UTC+06:00 (no seasonal change).
export const RIDE_TIME_ZONE = "Asia/Dhaka";
const DAY_MS = 86_400_000;
const RIDE_OFFSET = "+06:00";
const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: RIDE_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit"
});

export function rideDateKey(input: string | Date): string {
  const instant = typeof input === "string" ? new Date(input) : input;
  const parts = dateFormatter.formatToParts(instant);
  const get = (part: string) => parts.find(({ type }) => type === part)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function rideDeparture(date: string, time: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return new Date(NaN);
  const instant = new Date(`${date}T${time}:00${RIDE_OFFSET}`);
  // Date normalizes some invalid days (e.g. Feb 30); reject them instead.
  return Number.isFinite(instant.getTime()) && rideDateKey(instant) === date ? instant : new Date(NaN);
}

export function rideDayOffset(instant: string | Date, day: string): Date {
  const base = typeof instant === "string" ? new Date(instant) : instant;
  const date = rideDateKey(base);
  // Both date keys are date-only ISO strings, parsed at UTC midnight. Because
  // Bangladesh doesn't change clocks, this preserves the local wall time.
  return new Date(base.getTime() + Date.parse(day) - Date.parse(date));
}

export function todayKey(): string {
  return rideDateKey(new Date());
}

export function tomorrowKey(): string {
  return rideDateKey(new Date(Date.now() + DAY_MS));
}

// Estimated arrival = departure plus the drive time from geo.estimateDuration.
export function addHours(iso: string, hours: number): string {
  return new Date(Date.parse(iso) + hours * 3600 * 1000).toISOString();
}
