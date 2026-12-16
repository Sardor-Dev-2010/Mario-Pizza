export function csvCell(value: unknown): string {
  if (typeof value === "number") return String(value);
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}
