import { PageHeader } from "@/components/data-display";
import { Page } from "@/components/layout/page";

import { FaceEnrollmentPanel } from "../components/FaceEnrollmentPanel";

export function FaceEnrollmentPage() {
  return (
    <Page>
      <PageHeader
        title="Yuz tekshiruvi"
        description="Biometrik rozilik, saqlash va o‘chirish shartlari bilan tanishing. Kadr faqat siz tasdiqlagandan keyin yuboriladi va saqlanmaydi."
      />
      <FaceEnrollmentPanel />
    </Page>
  );
}
