import { isManagerRole } from "@/types/api";
/**Bonus and deduction management with approval actions.*/

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { Gift, MinusCircle, Plus, SlidersHorizontal } from "lucide-react";

import { PageHeader } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/feedback";
import { branchesApi } from "@/services/api/branches";
import { employeesApi } from "@/services/api/employees";
import { useAuthStore } from "@/stores/auth";

import { AdjustmentForm, AdjustmentTable } from "../components/CompensationComponents";
import { useAdjustmentAction, useAdjustments } from "../hooks/compensation.queries";
import { asRows } from "@/hooks";

export function AdjustmentsPage() {
  const location = useLocation();
  const role = useAuthStore((s) => s.user?.role);
  const canManage = isManagerRole(role);
  const [creating, setCreating] = useState(false);
  const isBonuses = location.pathname.endsWith("/bonuses");
  const isPenalties = location.pathname.endsWith("/penalties");
  const adjustmentType = isBonuses ? "BONUS" : isPenalties ? "DEDUCTION" : undefined;
  const adjustments = useAdjustments(
    isPenalties ? "penalties" : adjustmentType ? { adjustment_type: adjustmentType } : undefined,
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

  const title = isBonuses ? "Bonuslar" : isPenalties ? "Jarimalar" : "Mukofot va chegirmalar";
  const actionLabel = isBonuses ? "Yangi bonus" : isPenalties ? "Yangi jarima" : "Yangi tuzatish";
  const listTitle = isBonuses
    ? "Bonuslar ro‘yxati"
    : isPenalties
      ? "Jarimalar ro‘yxati"
      : "Yozuvlar";

  return (
    <Page>
      <PageHeader
        title={title}
        description={
          isBonuses
            ? "Smenadan keyingi har to‘liq daqiqa uchun 1 000 so‘m taklif qilinadi. Boshqa rahbar tasdiqlagach maoshga qo‘shiladi."
            : isPenalties
              ? "Dastlabki 10 daqiqa jarimasiz. Keyingi to‘liq daqiqalar uchun jarima boshqa rahbar tasdiqlagach maoshdan ayriladi."
              : "Faqat tasdiqlangan yozuvlar maoshga ta’sir qiladi."
        }
        actions={
          canManage ? (
            <Button onClick={() => setCreating(true)}>
              <Plus size={18} aria-hidden="true" /> {actionLabel}
            </Button>
          ) : undefined
        }
      />
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            {isPenalties ? (
              <MinusCircle size={18} aria-hidden="true" className="text-ink-600" />
            ) : isBonuses ? (
              <Gift size={18} aria-hidden="true" className="text-ink-600" />
            ) : (
              <SlidersHorizontal size={18} aria-hidden="true" className="text-ink-600" />
            )}
            <CardTitle>{listTitle}</CardTitle>
          </div>
          {adjustments.data && (
            <span className="text-caption tabular-nums text-ink-600">
              {adjustments.data.count} ta yozuv
            </span>
          )}
        </CardHeader>
        <CardContent>
          {adjustments.isError && (
            <ErrorState error={adjustments.error} onRetry={() => void adjustments.refetch()} />
          )}
          {!adjustments.isError && (
            <AdjustmentTable
              rows={adjustments.data?.results ?? []}
              loading={adjustments.isLoading}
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
    </Page>
  );
}
