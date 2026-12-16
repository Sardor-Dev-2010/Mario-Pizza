/**Employee self-service compensation view: own records only, mobile-first layout.*/

import { Banknote, CircleMinus, Clock3, Gift, Wallet } from "lucide-react";

import { Page, PageSection } from "@/components/layout/page";
import { PageHeader } from "@/components/data-display";
import { StatusBadge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { DataRow, StatTile } from "@/features/employee/components/MobileUI";
import { useAuthStore } from "@/stores/auth";
import { formatAmount, formatDate, formatMinutes, formatRange } from "@/utils/format";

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
  const rows: PayrollRecordRow[] = history.data?.results ?? [];

  return (
    <Page>
      <PageHeader
        title="Mening maoshim"
        description="Faqat sizning maosh ma’lumotlaringiz ko‘rsatiladi."
      />

      {summary.isLoading && <LoadingState label="Maosh ma’lumotlari yuklanmoqda…" />}
      {summary.isError && (
        <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      )}
      {summary.data && !hasCalculations && (
        <EmptyState
          title="Hali hisob-kitob qilinmagan"
          description="Maosh davri hisoblanib tasdiqlanganda ma’lumot shu yerda paydo bo‘ladi."
          icon={<Wallet size={32} strokeWidth={1.75} />}
        />
      )}
      {summary.data && hasCalculations && (
        <>
          <Card className="border-brand-600 bg-brand-600 text-white">
            <p className="text-caption text-white/80">To‘lanadigan</p>
            <p className="mt-1 break-words text-hero tabular-nums">
              {formatAmount(summary.data.net_amount)}{" "}
              <span className="text-base font-semibold">UZS</span>
            </p>
            <p className="mt-2 text-caption text-white/80">
              Hisoblangan davr: {summary.data.count} ta yozuv
            </p>
          </Card>
          <div className="grid grid-cols-2 gap-3">
            <StatTile
              label="Jami hisoblangan"
              value={formatAmount(summary.data.gross_amount)}
              icon={Banknote}
            />
            <StatTile
              label="Mukofotlar"
              value={formatAmount(summary.data.bonus_total)}
              icon={Gift}
            />
            <StatTile
              label="Chegirmalar"
              value={formatAmount(summary.data.deduction_total)}
              icon={CircleMinus}
              tone="late"
            />
            <StatTile label="Yozuvlar" value={summary.data.count} icon={Clock3} />
          </div>
        </>
      )}

      {hasCalculations && (
        <PageSection title="Maosh tarihi" description={`${summary.data?.count ?? 0} ta yozuv`}>
          <Card>
            <CardContent>
              {history.isLoading && <LoadingState label="Maosh tarixi yuklanmoqda…" />}
              {history.isError && (
                <ErrorState error={history.error} onRetry={() => void history.refetch()} />
              )}
              {history.data && !rows.length && (
                <EmptyState
                  title="Maosh yozuvi yo‘q"
                  description="Hisoblash tugallanganda yozuv paydo bo‘ladi."
                  icon={<Wallet size={32} strokeWidth={1.75} />}
                />
              )}
              {rows.length > 0 && (
                <ul className="space-y-3">
                  {rows.map((row) => (
                    <DataRow
                      key={row.id}
                      icon={Banknote}
                      title={formatRange(
                        formatDate(row.calculation_details?.period_start as string),
                        formatDate(row.calculation_details?.period_end as string),
                      )}
                      subtitle={`${formatMinutes(row.worked_minutes)} ishlangan`}
                      trailing={
                        <StatusBadge tone={row.status === "PAID" ? "present" : "info"}>
                          {PAYROLL_STATUS_LABELS[row.status] ?? row.status}
                        </StatusBadge>
                      }
                      action={
                        <span className="text-label font-bold tabular-nums text-ink">
                          <Money value={row.net_amount} currency={row.currency} />
                        </span>
                      }
                    />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </PageSection>
      )}
    </Page>
  );
}
