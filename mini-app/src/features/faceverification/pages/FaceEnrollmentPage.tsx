import { PageHeader } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { useAuthStore } from "@/stores/auth";

import { FaceEnrollmentPanel } from "../components/FaceEnrollmentPanel";
import { FaceMonitoringPanel } from "../components/FaceMonitoringPanel";

export function FaceEnrollmentPage() {
  const role = useAuthStore((s) => s.user?.role);
  return (
    <Page>
      <PageHeader
        title="Yuz tekshiruvi"
        description="Biometrik rozilik, saqlash va o‘chirish shartlari bilan tanishing. Kadr faqat siz tasdiqlagandan keyin yuboriladi va saqlanmaydi."
      />
      {role === "OWNER" ? <FaceMonitoringPanel /> : null}
      <FaceEnrollmentPanel />
    </Page>
  );
}
