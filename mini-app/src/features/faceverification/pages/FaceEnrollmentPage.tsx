import { PageHeader } from "@/components/data-display";

import { FaceEnrollmentPanel } from "../components/FaceEnrollmentPanel";

export function FaceEnrollmentPage() {
  return (
    <section className="space-y-5">
      <PageHeader
        title="Yuz tekshiruvi"
        description="Biometrik rozilik, saqlash va o‘chirish shartlari bilan tanishing. Kadr faqat siz tasdiqlagandan keyin yuboriladi va saqlanmaydi."
      />
      <FaceEnrollmentPanel />
    </section>
  );
}
