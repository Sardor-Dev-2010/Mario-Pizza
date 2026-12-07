/**Recruitment is not present in the current domain model — honest empty state, no mock data.*/

import { UserPlus } from "lucide-react";

import { PageHeader } from "@/components/data-display";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";

export function ManagerRecruitmentPage() {
  return (
    <section className="space-y-5">
      <PageHeader
        title="Ishga qabul qilish"
        description="Filial bo‘yicha nomzodlar va vakansiyalar."
      />
      <Card>
        <CardContent>
          <EmptyState
            icon={<UserPlus size={32} strokeWidth={1.75} />}
            title="Recruitment moduli mavjud emas"
            description="Hozirgi domenda nomzod va vakansiya obyektlari yo‘q. Xodimlarni Xodimlar bo‘limida yaratishingiz mumkin."
          />
        </CardContent>
      </Card>
    </section>
  );
}
