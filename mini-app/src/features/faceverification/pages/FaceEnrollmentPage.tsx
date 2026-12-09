import { PageHeader } from "@/components/data-display";

import { FaceEnrollmentPanel } from "../components/FaceEnrollmentPanel";

export function FaceEnrollmentPage() {
  return (
    <section className="space-y-5">
      <PageHeader
        title="Yuz tekshiruvi"
        description="Rozilik matni operator tomonidan kiritilgach yuz namunasini yuklang. Kadr xotiraga yozilmaydi."
      />
      <FaceEnrollmentPanel />
    </section>
  );
}
