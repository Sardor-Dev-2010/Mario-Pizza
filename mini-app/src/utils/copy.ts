import { formatDate, formatRange } from "@/utils/format";

export const humanizedCopy = {
  additionalPhone: "Qo‘shimcha raqam",
  birthDate: "Tug‘ilgan sana",
  edit: "O‘zgartirish",
  myRequests: "So‘rovlarim",
  noData: "Ma’lumot yo‘q",
  noRequests: "Hali so‘rovlar yo‘q",
  requestSent: "So‘rov yuborildi",
  requestCancelled: "So‘rov bekor qilindi",
  addCandidate: "Nomzod qo‘shish",
  noCandidate: "Nomzod yo‘q",
  stageUpdated: "Bosqich yangilandi",
  taskUpdated: "Vazifa yangilandi",
  checklistAdded: "Tekshiruv bandi qo‘shildi",
  commentAdded: "Izoh qo‘shildi",
  exportNoData: "Eksport qilish uchun ma’lumot yo‘q",
  // Callers pass ISO dates here; format them before composing the sentence.
  range: (from: string, to: string) => formatRange(formatDate(from), formatDate(to)),
} as const;
