/**Normalize Uzbekistan phone numbers to E.164 (+998XXXXXXXXX).*/

export function normalizeUzPhone(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.startsWith("998") && digits.length === 12) return `+998${digits.slice(3)}`;
  if (digits.length === 9) return `+998${digits}`;
  throw new Error("Telefon raqami noto‘g‘ri. 9 xonali raqam kiriting.");
}
