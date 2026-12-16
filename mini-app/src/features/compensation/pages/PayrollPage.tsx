import { panelForRole } from "@/app/guards/panel";
import { isManagerRole, isOwnerRole } from "@/types/api";
/**Payroll periods list, creation and lifecycle actions.*/

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarRange, Plus } from "lucide-react";

import { PageHeader } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { AdvancesPage } from "@/features/advances/pages/AdvancesPage";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/feedback";
import { asRows } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { useAuthStore } from "@/stores/auth";

import { PayrollPeriodTable, PeriodForm } from "../components/CompensationComponents";
import { usePayrollPeriods, usePeriodAction } from "../hooks/compensation.queries";

export function PayrollPage() {
  const role = useAuthStore((s) => s.user?.role);
  const canManage = isManagerRole(role);
  const canClose = isOwnerRole(role);
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();
  const panel = panelForRole(role);
  const periods = usePayrollPeriods();
  const action = usePeriodAction();
  const branches = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
  });

  return (
    <Page>
      <PageHeader
        title="Ish haqi"
        description="Maosh davrlari, hisoblash → tasdiqlash → yopish va avanslar bitta panelda. Yopilgan davr o‘zgarishga yopiq."
        actions={
          canManage ? (
            <Button onClick={() => setCreating(true)}>
              <Plus size={18} aria-hidden="true" /> Yangi davr
            </Button>
          ) : undefined
        }
      />
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CalendarRange size={18} aria-hidden="true" className="text-ink-600" />
            <CardTitle>Davrlar</CardTitle>
          </div>
          {periods.data && (
            <span className="text-caption tabular-nums text-ink-600">
              {periods.data.count} ta davr
            </span>
          )}
        </CardHeader>
        <CardContent>
          {periods.isError && (
            <ErrorState error={periods.error} onRetry={() => void periods.refetch()} />
          )}
          {!periods.isError && (
            <PayrollPeriodTable
              rows={periods.data?.results ?? []}
              loading={periods.isLoading}
              canManage={canManage}
              canClose={canClose}
              onSelect={(id) => navigate(`/${panel}/compensation/payroll/${id}`)}
              onAction={(id, name, payload) => action.mutate({ id, action: name, payload })}
            />
          )}
        </CardContent>
      </Card>
      <PeriodForm
        open={creating}
        onClose={() => setCreating(false)}
        branches={asRows(branches.data).map((branch) => ({ id: branch.id, name: branch.name }))}
      />
      {isOwnerRole(role) ? <AdvancesPage embedded /> : null}
    </Page>
  );
}
