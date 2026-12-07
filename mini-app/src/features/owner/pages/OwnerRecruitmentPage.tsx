/**Recruitment absent in the current domain — explicit empty state, no mock candidates.*/

import { UserPlus } from "lucide-react";

import { PageHeader } from "@/components/data-display";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";

export function OwnerRecruitmentPage() {
  return (
    <section className="space-y-5">
      <PageHeader title="Ishga qabul qilish" description="Nomzodlar, vakansiyalar va suhbatlar." />
      <Card>
        <CardContent>
          <EmptyState
            icon={<UserPlus size={32} strokeWidth={1.75} />}
            title="Recruitment moduli mavjud emas"
            description="Hozirgi domenda nomzod va vakansiya modellari yo‘q. Xodim yaratish Xodimlar bo‘limida mavjud."
          />
        </CardContent>
      </Card>
    </section>
  );
}
