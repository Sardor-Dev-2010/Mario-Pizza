/**Uzbek rendering of known backend validation messages. Unknown text is kept as-is.*/

const BACKEND_MESSAGES_UZ: Record<string, string> = {
  "Complete all required checklist items before submitting.":
    "Yuborishdan oldin barcha majburiy tekshiruv bandlarini bajaring.",
  "Assign at least one employee before publishing.":
    "E’lon qilishdan oldin kamida bitta xodimni tayinlang.",
  "You cannot verify a task you created.": "O‘zingiz yaratgan vazifani tasdiqlay olmaysiz.",
  "Rejection reason is required.": "Rad etish sababini yozing.",
  "Task title is required.": "Vazifa nomi majburiy.",
  "Checklist title is required.": "Tekshiruv bandi nomi majburiy.",
  "Comment cannot be empty.": "Izoh bo‘sh bo‘lmasligi kerak.",
  "Comment is too long.": "Izoh juda uzun.",
  "Deadline must be after the start time.": "Muddat boshlanish vaqtidan keyin bo‘lishi kerak.",
  "Employee is not an active member of this branch.": "Xodim bu filialning faol a’zosi emas.",
  "This field is required.": "Bu maydon majburiy.",
  "This field may not be blank.": "Bu maydon bo‘sh bo‘lmasligi kerak.",
  "Ensure that there are no more than 6 decimal places.":
    "Koordinata 6 ta kasr xonasidan oshmasligi kerak.",
  "Telefon yoki parol noto‘g‘ri.": "Telefon yoki parol noto‘g‘ri. Qaytadan urinib ko‘ring.",
  "Hisob faol emas.": "Hisobingiz faol emas. Administrator bilan bog‘laning.",
  "Vaqtinchalik parol muddati tugagan.":
    "Vaqtinchalik parol muddati tugadi. Administrator bilan bog‘laning.",
  "Avval doimiy parol o‘rnating.": "Avval doimiy parol o‘rnating.",
  "Tasdiqlash kutilmoqda": "Tasdiqlash kutilmoqda",
  "Currency is not configured for this branch.":
    "Bu filial uchun valyuta sozlanmagan. «Oylik» bo‘limida moliyaviy siyosatni sozlang.",
  "Currency must be explicitly configured for this branch.":
    "Bu filial uchun valyuta sozlanmagan. «Oylik» bo‘limida moliyaviy siyosatni sozlang.",
};

/**Common DRF validation sentences carry their limit inside the text. */
const BACKEND_PATTERNS_UZ: [RegExp, (match: RegExpMatchArray) => string][] = [
  [
    /^Ensure this value is less than or equal to (\d+)\.$/,
    (m) => `Qiymat ${m[1]} dan katta bo‘lmasligi kerak.`,
  ],
  [
    /^Ensure this value is greater than or equal to (\d+)\.$/,
    (m) => `Qiymat ${m[1]} dan kichik bo‘lmasligi kerak.`,
  ],
  [
    /^Ensure this value has at most (\d+) characters?.*$/,
    (m) => `Matn ${m[1]} belgidan oshmasligi kerak.`,
  ],
  [/^Not found\.$/, () => "Ma’lumot topilmadi."],
  [/^Invalid input\.$/, () => "Kiritilgan qiymat noto‘g‘ri."],
  [
    /^Expected a (?:list|dict|number|string|date|datetime).*$/,
    () => "Ma’lumot formati noto‘g‘ri. Sahifani yangilab, qaytadan urinib ko‘ring.",
  ],
  [/^Method "\w+" not allowed\.$/, () => "Bu amal ruxsat etilmagan."],
];

export function localizeBackendMessage(message: string): string {
  const trimmed = message.trim();
  const known = BACKEND_MESSAGES_UZ[trimmed];
  if (known) return known;
  for (const [pattern, render] of BACKEND_PATTERNS_UZ) {
    const match = trimmed.match(pattern);
    if (match) return render(match);
  }
  return trimmed;
}
