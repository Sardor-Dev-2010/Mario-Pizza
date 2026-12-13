/**Employee self-service compensation view: own records only.*/

import { useAuthStore } from "@/stores/auth";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { formatDate, formatMinutes, formatRange } from "@/utils/format";

import { Money } from "../components/CompensationComponents";
import { useMyCompensationHistory, useMyCompensationSummary } from "../hooks/compensation.queries";
import type { PayrollRecordRow } from "../types";

const PAYROLL_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Qoralama",
  CALCULATED: "Hisoblangan",
  APPROVED: "Tasdiqlangan",
  CLOSED: "Yopilgan",
  PAID: "To‘langan",
};

export function MyCompensationPage() {
  const user = useAuthStore((s) => s.user);
  const summary = useMyCompensationSummary(user?.id ?? "");
  const history = useMyCompensationHistory(user?.id ?? "");
  const hasCalculations = (summary.data?.count ?? 0) > 0;

  const columns: Column<PayrollRecordRow>[] = [
    {
      key: "period",
      header: "Davr",
      cell: (row) =>
        formatRange(
          formatDate(row.calculation_details?.period_start as string),
          formatDate(row.calculation_details?.period_end as string),
        ),
    },
    {
      key: "worked",
      header: "Ish vaqti",
      cell: (row) => formatMinutes(row.worked_minutes),
      numeric: true,
    },
    {
      key: "gross",
      header: "Hisoblangan",
      cell: (row) => <Money value={row.gross_amount} currency={row.currency} />,
      numeric: true,
    },
    {
      key: "bonus",
      header: "Mukofot",
      cell: (row) => <Money value={row.bonus_total} currency={row.currency} />,
      numeric: true,
    },
    {
      key: "deduction",
      header: "Chegirma",
      cell: (row) => <Money value={row.deduction_total} currency={row.currency} />,
      numeric: true,
    },
    {
      key: "net",
      header: "To‘lanadigan",
      cell: (row) => <Money value={row.net_amount} currency={row.currency} />,
      numeric: true,
    },
    {
      key: "status",
      header: "Holat",
      cell: (row) => PAYROLL_STATUS_LABELS[row.status] ?? row.status,
    },
  ];

  return (
    <section className="space-y-5">
      <PageHeader
        title="Mening maoshim"
        description="Faqat sizning maosh ma’lumotlaringiz ko‘rsatiladi."
      />

      {summary.isLoading && <LoadingState />}
      {summary.isError && (
        <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      )}
      {summary.data && !hasCalculations && (
        <Card>
          <CardContent>
            <EmptyState
              title="Hali hisob-kitob qilinmagan"
              description="Maosh davri hisoblanib tasdiqlanganda ma’lumot shu yerda paydo bo‘ladi."
            />
          </CardContent>
        </Card>
      )}
      {summary.data && hasCalculations && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader>
              <CardTitle>Jami hisoblangan</CardTitle>
            </CardHeader>
            <CardContent>
              <Money value={summary.data.gross_amount} currency="UZS" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>To‘lanadigan</CardTitle>
            </CardHeader>
            <CardContent>
              <Money value={summary.data.net_amount} currency="UZS" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Mukofotlar</CardTitle>
            </CardHeader>
            <CardContent>
              <Money value={summary.data.bonus_total} currency="UZS" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Chegirmalar</CardTitle>
            </CardHeader>
            <CardContent>
              <Money value={summary.data.deduction_total} currency="UZS" />
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Maosh tarixi</CardTitle>
          <span className="text-caption text-ink-600">{summary.data?.count ?? 0} ta yozuv</span>
        </CardHeader>
        <CardContent>
          {history.isLoading && <LoadingState />}
          {history.isError && (
            <ErrorState error={history.error} onRetry={() => void history.refetch()} />
          )}
          {history.data && (
            <DataTable
              columns={columns}
              rows={history.data.results}
              empty={
                <EmptyState
                  title="Maosh yozuvi yo‘q"
                  description="Hisoblash tugallanganda yozuv paydo bo‘ladi."
                />
              }
            />
          )}
          {!history.data && !history.isLoading && !history.isError && (
            <EmptyState
              title="Maosh yozuvi yo‘q"
              description="Hisoblash tugallanganda yozuv paydo bo‘ladi."
            />
          )}
        </CardContent>
      </Card>
    </section>
  );
}
