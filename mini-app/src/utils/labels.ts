/**Single source of truth for domain status labels shown in analytics and tables.

Backend keeps stable machine keys; the UI always shows the Uzbek human label.
*/
const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Qoralama",
  CALCULATED: "Hisoblangan",
  PENDING_APPROVAL: "Tasdiqlash kutilmoqda",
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
  VERIFIED_INSIDE: "Ofis hududida",
  LOW_ACCURACY: "Past aniqlik",
  OUTSIDE_GEOFENCE: "Chegaradan tashqari",
  LOCATION_PERMISSION_DENIED: "GPS ruxsati yo‘q",
  LOCATION_UNAVAILABLE: "GPS ma’lumoti yo‘q",
  LOCATION_REVIEW_REQUIRED: "Joylashuv tekshiruvi kerak",
  CHECK_IN: "Kelish",
  CHECK_OUT: "Ketish",
};

export function statusLabel(value: string | null | undefined): string {
  if (!value) return "—";
  return STATUS_LABELS[value] ?? value;
}

/**Audit actions stay machine-readable in the API; the table shows a human Uzbek label.*/
const AUDIT_NAMESPACES: Record<string, string> = {
  auth: "Kirish",
  accounts: "Hisob",
  employee: "Xodim",
  employees: "Xodim",
  branch: "Filial",
  branches: "Filial",
  department: "Bo‘lim",
  departments: "Bo‘lim",
  attendance: "Davomat",
  compensation: "Oylik",
  payroll: "Oylik",
  adjustment: "Bonus/jarima",
  advance: "Avans",
  advances: "Avans",
  dayoff: "Dam olish",
  dayoffs: "Dam olish",
  task: "Vazifa",
  tasks: "Vazifa",
  face: "Yuz tekshiruvi",
  faceverification: "Yuz tekshiruvi",
  notification: "Bildirishnoma",
  notifications: "Bildirishnoma",
  recruitment: "Rekruting",
  candidate: "Nomzod",
  user: "Foydalanuvchi",
};

const AUDIT_ACTIONS: Record<string, string> = {
  login: "Tizimga kirish",
  logout: "Tizimdan chiqish",
  created: "Yaratildi",
  updated: "O‘zgartirildi",
  deleted: "O‘chirildi",
  submitted: "Yuborildi",
  approved: "Tasdiqlandi",
  rejected: "Rad etildi",
  cancelled: "Bekor qilindi",
  calculated: "Hisoblandi",
  pending_approval: "Tasdiqlash kutmoqda",
  closed: "Yopildi",
  reopened: "Qayta ochildi",
  paid: "To‘landi",
  check_in: "Keldi",
  check_out: "Ketdi",
  password_reset: "Parol tiklandi",
  consent_given: "Rozilik berildi",
  consent_withdrawn: "Rozilik qaytarib olindi",
};

export function auditActionLabel(action: string | null | undefined): string {
  if (!action) return "—";
  const parts = action.split(".");
  const namespace = AUDIT_NAMESPACES[parts[0]] ?? parts[0];
  const tail = parts.slice(1).join(".");
  const act =
    AUDIT_ACTIONS[tail] ??
    AUDIT_ACTIONS[parts[parts.length - 1]] ??
    parts[parts.length - 1].replace(/_/g, " ");
  return `${namespace}: ${act}`;
}
