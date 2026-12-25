/**Date/time and number formatting. Technical values use mono in the UI layer.*/

/**Neutral placeholder for unavailable data. A valid zero is never replaced by this.*/
export const NO_VALUE = "—";
export const EMPTY_TEXT = NO_VALUE;

/**Displays nullable data: 0 stays 0, null/undefined and blank text become NO_VALUE.*/
export function displayValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return NO_VALUE;
  if (typeof value === "number") return String(value);
  const text = value.trim();
  return text ? text : NO_VALUE;
}

const UZ_MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];

/**Uzbek long date, e.g. `11-dekabr, 2026-yil`. Uses fixed month names, not ICU. */
export function formatLongDate(value: string | Date = new Date()): string {
  const date =
    value instanceof Date ? value : new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return EMPTY_TEXT;
  return `${date.getDate()}-${UZ_MONTHS[date.getMonth()]}, ${date.getFullYear()}-yil`;
}

/**Compact axis label `dd.mm`, matching the dd.mm.yyyy used everywhere else.*/
export function formatDayMonth(value: string | null | undefined): string {
  if (!value) return EMPTY_TEXT;
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return EMPTY_TEXT;
  return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function formatMonthYear(date: Date): string {
  return `${UZ_MONTHS[date.getMonth()]}, ${date.getFullYear()}`;
}

export function formatRange(from: string, to: string): string {
  if (!from && !to) return EMPTY_TEXT;
  if (!to) return from;
  if (!from) return to;
  return `${from} dan ${to} gacha`;
}

export function formatTime(value: string | null | undefined, timeZone?: string): string {
  if (!value) return EMPTY_TEXT;
  try {
    return new Intl.DateTimeFormat("uz-UZ", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone,
    }).format(new Date(value));
  } catch {
    return EMPTY_TEXT;
  }
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return EMPTY_TEXT;
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return EMPTY_TEXT;
  // Manual dd.mm.yyyy: Chrome's uz-UZ locale renders dates year-first (2026-12-19).
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}.${month}.${date.getFullYear()}`;
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return EMPTY_TEXT;
  return `${formatDate(value)} ${formatTime(value)}`;
}

/**One money renderer for the whole app; locale grouping comes from `uz-UZ`. */
export function formatAmount(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return EMPTY_TEXT;
  const amount = Number(value);
  if (!Number.isFinite(amount)) return EMPTY_TEXT;
  return amount.toLocaleString("uz-UZ");
}

export function formatMoney(value: string | number | null | undefined, currency = "UZS"): string {
  const amount = formatAmount(value);
  return amount === EMPTY_TEXT ? EMPTY_TEXT : `${amount} ${currency}`;
}

export function formatMinutes(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "0";
  const minutes = Number(value);
  if (!Number.isFinite(minutes)) return "0";
  // Round once before splitting so the remainder can never reach 60
  // (e.g. 119.6 minutes must read "2 soat 0 daq", not "1 soat 60 daq").
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest} daq`;
  return `${hours} soat ${rest} daq`;
}

export function formatDistance(value: string | null | undefined): string {
  if (!value) return EMPTY_TEXT;
  const meters = Number(value);
  if (!Number.isFinite(meters)) return EMPTY_TEXT;
  return `${Math.round(meters)} m`;
}

export function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/**Current month in local time as `YYYY-MM` (never shifted by UTC).*/
export function currentMonthIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function monthBounds(month: Date = new Date()): { from: string; to: string } {
  const year = month.getFullYear();
  const index = month.getMonth();
  const from = new Date(year, index, 1);
  const to = new Date(year, index + 1, 0);
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { from: iso(from), to: iso(to) };
}

export function initials(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
