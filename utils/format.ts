const ID = "id-ID";

export const formatDate = (d: string | null | undefined, style: "long" | "short" | "day" = "long") => {
  if (!d) return "-";
  const date = new Date(`${d.slice(0, 10)}T00:00:00Z`);
  const opt: Intl.DateTimeFormatOptions =
    style === "long" ? { day: "numeric", month: "long", year: "numeric" }
    : style === "short" ? { day: "numeric", month: "short" }
    : { weekday: "long", day: "numeric", month: "long", year: "numeric" };
  return new Intl.DateTimeFormat(ID, { ...opt, timeZone: "UTC" }).format(date);
};
export const formatMonth = (ym: string, short = false) =>
  new Intl.DateTimeFormat(ID, { month: short ? "short" : "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym.slice(0, 7)}-01T00:00:00Z`));

export const formatTime = (iso: string, tz: string) =>
  new Intl.DateTimeFormat(ID, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz }).format(new Date(iso)).replace(".", ":");
export const formatDateTime = (iso: string, tz: string) =>
  `${new Intl.DateTimeFormat(ID, { day: "numeric", month: "short", year: "numeric", timeZone: tz }).format(new Date(iso))}, ${formatTime(iso, tz)}`;

export const todayIn = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());

export function addDays(d: string, n: number) {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}
export function monthRange(ym: string): [string, string] {
  const [y, m] = ym.split("-").map(Number);
  return [`${ym}-01`, new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)];
}
/** Senin sampai Minggu dari tanggal yang diberikan. */
export function weekRange(d: string): [string, string] {
  const day = (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;
  return [addDays(d, -day), addDays(d, 6 - day)];
}

export const formatScore = (n: number | null | undefined) =>
  n === null || n === undefined ? "-" : new Intl.NumberFormat(ID, { maximumFractionDigits: 2 }).format(n);
export const formatPercent = (n: number | null | undefined) =>
  n === null || n === undefined ? "-" : `${new Intl.NumberFormat(ID, { maximumFractionDigits: 1 }).format(n)}%`;

export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");
