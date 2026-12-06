/**Date/time and number formatting. Technical values use mono in the UI layer.*/

export function formatTime(value: string | null | undefined, timeZone?: string): string {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("uz-UZ", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone,
    }).format(new Date(value));
  } catch {
    return "—";
  }
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("uz-UZ", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  return `${formatDate(value)} ${formatTime(value)}`;
}

export function formatMinutes(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "0";
  const minutes = Number(value);
  if (!Number.isFinite(minutes)) return "0";
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  if (hours === 0) return `${rest} daq`;
  return `${hours} soat ${rest} daq`;
}

export function formatDistance(value: string | null | undefined): string {
  if (!value) return "—";
  const meters = Number(value);
  if (!Number.isFinite(meters)) return "—";
  return `${Math.round(meters)} m`;
}

export function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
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
