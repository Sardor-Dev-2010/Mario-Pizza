import { isManagerRole } from "@/types/api";
/**Bonus and deduction management with approval actions.*/

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";

import { PageHeader } from "@/components/data-display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { branchesApi } from "@/services/api/branches";
import { employeesApi } from "@/services/api/employees";
import { useAuthStore } from "@/stores/auth";

import { AdjustmentForm, AdjustmentTable } from "../components/CompensationComponents";
import { CompensationTabs } from "../components/CompensationTabs";
import { useAdjustmentAction, useAdjustments } from "../hooks/compensation.queries";
import { asRows } from "@/hooks";

export function AdjustmentsPage() {
  const location = useLocation();
  const role = useAuthStore((s) => s.user?.role);
  const canManage = isManagerRole(role);
  const [creating, setCreating] = useState(false);
  const isBonuses = location.pathname.endsWith("/bonuses");
  const isPenalties = location.pathname.endsWith("/penalties");
  const isAdvances = location.pathname.endsWith("/manager/advances");
  const adjustmentType = isBonuses ? "BONUS" : isPenalties ? "DEDUCTION" : undefined;
  const adjustments = useAdjustments(
    adjustmentType ? { adjustment_type: adjustmentType } : undefined,
  );
  const action = useAdjustmentAction();
  const employees = useQuery({
    queryKey: ["employees", "list"],
    queryFn: () => employeesApi.list({ page_size: 100 }),
  });
  const branches = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
  });

  if (isAdvances) {
    return (
      <section className="space-y-5">
        <PageHeader title="Avanslar" description="Xodim avanslari va qaytarimlari." />
        <EmptyState
          title="Avanslar hozircha ulanmagan"
          description="Mavjud bonus, jarima va tuzatishlar bilan aralashtirilmaydi. Alohida avans hisob-kitobi biznes qoidasi tasdiqlanmagan."
        />
      </section>
    );
  }

  const title = isBonuses ? "Bonuslar" : isPenalties ? "Jarimalar" : "Mukofot va chegirmalar";
  const actionLabel = isBonuses ? "Yangi bonus" : isPenalties ? "Yangi jarima" : "Yangi tuzatish";

  return (
    <section className="space-y-5">
      <CompensationTabs />
      <PageHeader
        title={title}
        description="Faqat tasdiqlangan yozuvlar maosh hisobiga kiritiladi. Tuzatishlar qaytarish yozuvi bilan tuzatiladi."
        actions={
          canManage ? <Button onClick={() => setCreating(true)}>{actionLabel}</Button> : undefined
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>
            {isBonuses ? "Bonus yozuvlari" : isPenalties ? "Jarima yozuvlari" : "Tuzatishlar"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {adjustments.isLoading && <LoadingState />}
          {adjustments.isError && (
            <ErrorState error={adjustments.error} onRetry={() => void adjustments.refetch()} />
          )}
          {adjustments.data && adjustments.data.results.length === 0 && !adjustments.isLoading && (
            <EmptyState
              title="Yozuv yo‘q"
              description="Boshqa filtrlar yoki yangi yozuv tekshiring."
            />
          )}
          {adjustments.data && adjustments.data.results.length > 0 && (
            <AdjustmentTable
              rows={adjustments.data.results}
              canApprove={canManage}
              onAction={(id, name, payload) =>
                void action.mutateAsync({ id, action: name, payload })
              }
            />
          )}
        </CardContent>
      </Card>
      <AdjustmentForm
        open={creating}
        onClose={() => setCreating(false)}
        lockedAdjustmentType={adjustmentType}
        employees={asRows(employees.data).map((item) => ({
          id: item.id,
          full_name: item.full_name,
        }))}
        branches={asRows(branches.data).map((branch) => ({ id: branch.id, name: branch.name }))}
      />
    </section>
  );
}
