import { isManagerRole } from "@/types/api";
/**Bonus and deduction management with approval actions.*/

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { branchesApi } from "@/services/api/branches";
import { employeesApi } from "@/services/api/employees";
import { useAuthStore } from "@/stores/auth";

import { AdjustmentForm, AdjustmentTable } from "../components/CompensationComponents";
import { useAdjustmentAction, useAdjustments } from "../hooks/compensation.queries";
import { asRows } from "@/hooks";

export function AdjustmentsPage() {
  const role = useAuthStore((s) => s.user?.role);
  const canManage = isManagerRole(role);
  const [creating, setCreating] = useState(false);
  const adjustments = useAdjustments();
  const action = useAdjustmentAction();
  const employees = useQuery({
    queryKey: ["employees", "list"],
    queryFn: () => employeesApi.list({ page_size: 100 }),
  });
  const branches = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
  });

  return (
    <section className="space-y-5">
      <PageHeader
        title="Mukofot va chegirmalar"
        description="Faqat tasdiqlangan tuzatishlar maosh hisobiga kiritiladi. Tuzatishlar qaytarish yozuvi bilan tuzatiladi."
        actions={
          canManage ? <Button onClick={() => setCreating(true)}>Yangi tuzatish</Button> : undefined
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>Tuzatishlar</CardTitle>
        </CardHeader>
        <CardContent>
          {adjustments.isLoading && <LoadingState />}
          {adjustments.isError && (
            <ErrorState error={adjustments.error} onRetry={() => void adjustments.refetch()} />
          )}
          {adjustments.data && (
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
        employees={asRows(employees.data).map((item) => ({
          id: item.id,
          full_name: item.full_name,
        }))}
        branches={asRows(branches.data).map((branch) => ({ id: branch.id, name: branch.name }))}
      />
    </section>
  );
}
