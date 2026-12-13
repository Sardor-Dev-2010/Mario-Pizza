/**Single source of truth for domain status labels shown in analytics and tables.

Backend keeps stable machine keys; the UI always shows the Uzbek human label.
*/
const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Qoralama",
  PENDING: "Kutilmoqda",
  OPEN: "Ochiq",
  IN_PROGRESS: "Bajarilmoqda",
  SUBMITTED: "Tekshiruvda",
  REVIEW: "Tekshiruvda",
  APPROVED: "Tasdiqlangan",
  COMPLETED: "Bajarildi",
  REJECTED: "Rad etildi",
  CANCELLED: "Bekor qilingan",
  CLOSED: "Yopilgan",
  PAID: "To'langan",
  ACTIVE: "Faol",
  INACTIVE: "Nofaol",
  SUSPENDED: "Vaqtincha to'xtatilgan",
  TERMINATED: "Ishdan bo'shatilgan",
  NEW: "Yangi",
  REVIEWING: "Ko'rib chiqilmoqda",
  INTERVIEW: "Suhbat",
  HIRED: "Ishga olindi",
  VERIFIED: "Tasdiqlangan",
  LOW_ACCURACY: "Past aniqlik",
  OUTSIDE_GEOFENCE: "Chegaradan tashqari",
  LOCATION_REVIEW_REQUIRED: "Joylashuv tekshiruvi kerak",
};

export function statusLabel(value: string | null | undefined): string {
  if (!value) return "—";
  return STATUS_LABELS[value] ?? value;
}
