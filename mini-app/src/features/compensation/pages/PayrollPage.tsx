import { panelForRole } from "@/app/guards/panel";
import { isManagerRole, isOwnerRole } from "@/types/api";
/**Payroll periods list, creation and lifecycle actions.*/

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { AdvancesPage } from "@/features/advances/pages/AdvancesPage";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { asRows } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { useAuthStore } from "@/stores/auth";

import { PayrollPeriodTable, PeriodForm } from "../components/CompensationComponents";
import { CompensationTabs } from "../components/CompensationTabs";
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
    <section className="space-y-5">
      <CompensationTabs />
      <PageHeader
        title="Ish haqi"
        description="Maosh davrlari, hisoblash → tasdiqlash → yopish va avanslar bitta panelda. Yopilgan davr o‘zgarishga yopiq."
        actions={
          canManage ? <Button onClick={() => setCreating(true)}>Yangi davr</Button> : undefined
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>Davrlar</CardTitle>
        </CardHeader>
        <CardContent>
          {periods.isLoading && <LoadingState />}
          {periods.isError && (
            <ErrorState error={periods.error} onRetry={() => void periods.refetch()} />
          )}
          {periods.data && (
            <PayrollPeriodTable
              rows={periods.data.results}
              canManage={canManage}
              canClose={canClose}
              onSelect={(id) => navigate(`/${panel}/compensation/payroll/${id}`)}
              onAction={(id, name, payload) =>
                void action.mutateAsync({ id, action: name, payload })
              }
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
    </section>
  );
}
