/**Role-scoped employee financial history: adjustments, reversals, advances, payroll.*/

import { useQuery } from "@tanstack/react-query";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import {
  AdjustmentTable,
  PayrollRecordTable,
} from "@/features/compensation/components/CompensationComponents";
import {
  useAdjustmentAction,
  useAdjustments,
} from "@/features/compensation/hooks/compensation.queries";
import type { PayrollRecordRow } from "@/features/compensation/types";
import { advancesApi } from "@/services/api/advances";
import type { Advance } from "@/types/api";
import { statusLabel } from "@/utils/labels";

export function EmployeeFinancialSection({ employeeId }: { employeeId: string }) {
  const adjustments = useAdjustments({ employee_id: employeeId, page_size: 100 });
  const action = useAdjustmentAction();
  const payroll = useQuery({
    queryKey: ["compensation", "employee-history", employeeId],
    queryFn: () => compensationEmployeeHistory(employeeId),
    enabled: Boolean(employeeId),
  });
  const advances = useQuery({
    queryKey: ["advances", "employee", employeeId],
    queryFn: () => advancesApi.list({ employee_id: employeeId, page_size: 50 }),
    enabled: Boolean(employeeId),
  });

  return (
    <section className="space-y-4" aria-labelledby="employee-financial-title">
      <h2 id="employee-financial-title" className="text-sub text-ink">
        Moliyaviy tarix
      </h2>

      <Card>
        <CardHeader>
          <CardTitle>Bonus, jarima va tuzatishlar</CardTitle>
        </CardHeader>
        <CardContent>
          {adjustments.isLoading && <LoadingState />}
          {adjustments.isError && (
            <ErrorState error={adjustments.error} onRetry={() => void adjustments.refetch()} />
          )}
          {adjustments.data && (
            <AdjustmentTable
              rows={adjustments.data.results}
              canApprove={false}
              onAction={(id, name, payload) =>
                void action.mutateAsync({ id, action: name, payload })
              }
            />
          )}
          <p className="mt-3 text-caption text-ink-600">
            Bekor qilingan/rad etilgan hisob yozuvlari saqlanadi; tuzatish yangi reversal yozuvi
            orqali qilinadi.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Avanslar</CardTitle>
        </CardHeader>
        <CardContent>
          {advances.isLoading && <LoadingState />}
          {advances.isError && (
            <ErrorState error={advances.error} onRetry={() => void advances.refetch()} />
          )}
          {advances.data &&
            (advances.data.results.length ? (
              <ul className="space-y-2">
                {advances.data.results.map((row: Advance) => (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-input bg-mist p-3 text-label"
                  >
                    <span>{row.advance_date}</span>
                    <span className="tabular-nums">
                      {Number(row.amount).toLocaleString("uz-UZ")} {row.currency}
                    </span>
                    <span className="text-ink-600">{statusLabel(row.status)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="Avans yo‘q"
                description="Berilgan avanslar shu yerda ko‘rinadi."
                bare
              />
            ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payroll tarixi</CardTitle>
        </CardHeader>
        <CardContent>
          {payroll.isLoading && <LoadingState />}
          {payroll.isError && (
            <ErrorState error={payroll.error} onRetry={() => void payroll.refetch()} />
          )}
          {payroll.data && <PayrollRecordTable rows={payroll.data} />}
        </CardContent>
      </Card>
    </section>
  );
}

async function compensationEmployeeHistory(employeeId: string): Promise<PayrollRecordRow[]> {
  const { compensationApi } = await import("@/features/compensation/api/compensation.api");
  const data = await compensationApi.employeeHistory(employeeId, { page_size: 100 });
  return data.results;
}
