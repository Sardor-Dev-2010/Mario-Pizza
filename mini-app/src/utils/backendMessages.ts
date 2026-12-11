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
};

export function localizeBackendMessage(message: string): string {
  const trimmed = message.trim();
  return BACKEND_MESSAGES_UZ[trimmed] ?? message;
}
