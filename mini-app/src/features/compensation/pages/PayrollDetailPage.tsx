/**Payroll detail: employee-level snapshot rows for one period.*/

import { useParams } from "react-router-dom";

import { panelForRole } from "@/app/guards/panel";
import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page, PageSection } from "@/components/layout/page";
import { ErrorState } from "@/components/ui/feedback";
import { useAuthStore } from "@/stores/auth";

import { Money, PayrollRecordTable } from "../components/CompensationComponents";
import { usePayrollRecords } from "../hooks/compensation.queries";
import type { PayrollRecordRow } from "../types";

export function PayrollDetailPage() {
  const { periodId = "" } = useParams();
  const role = useAuthStore((s) => s.user?.role);
  const records = usePayrollRecords({ payroll_period_id: periodId, page_size: 100 });

  const detailColumns: Column<PayrollRecordRow>[] = [
    {
      key: "employee",
      header: "Xodim",
      cell: (record) => <span className="font-semibold">{record.employee_name}</span>,
    },
    {
      key: "salary",
      header: "Asosiy summa",
      numeric: true,
      cell: (record) => (
        <Money
          value={String(record.calculation_details.salary_amount ?? "0.00")}
          currency={record.currency}
        />
      ),
    },
    {
      key: "bonus",
      header: "Bonus",
      numeric: true,
      cell: (record) => <Money value={record.bonus_total} currency={record.currency} />,
    },
    {
      key: "penalty",
      header: "Jarima",
      numeric: true,
      cell: (record) => (
        <Money
          value={String(record.calculation_details.penalty_total ?? "0.00")}
          currency={record.currency}
        />
      ),
    },
    {
      key: "advance",
      header: "Avans",
      numeric: true,
      cell: (record) => (
        <Money
          value={String(record.calculation_details.advance_deduction_total ?? "0.00")}
          currency={record.currency}
        />
      ),
    },
    {
      key: "other",
      header: "Boshqa chegirma",
      numeric: true,
      hideOnMobile: true,
      cell: (record) => (
        <Money
          value={String(record.calculation_details.other_deduction_total ?? "0.00")}
          currency={record.currency}
        />
      ),
    },
    {
      key: "deduction",
      header: "Jami chegirma",
      numeric: true,
      cell: (record) => <Money value={record.deduction_total} currency={record.currency} />,
    },
    {
      key: "gross",
      header: "Jami hisoblangan",
      numeric: true,
      hideOnMobile: true,
      cell: (record) => <Money value={record.gross_amount} currency={record.currency} />,
    },
    {
      key: "net",
      header: "Qo‘lga tegadi",
      numeric: true,
      cell: (record) => (
        <span className="font-semibold">
          <Money value={record.net_amount} currency={record.currency} />
        </span>
      ),
    },
  ];

  const rows = records.data?.results ?? [];

  return (
    <Page>
      <PageHeader
        title="Maosh tafsiloti"
        description="Saqlangan hisoblash snapshotlari; yopilgan davr qayta hisoblanmaydi."
        backTo={{
          label: "Oylik davrlariga qaytish",
          to: `/${panelForRole(role)}/compensation/payroll`,
        }}
      />
      {records.isError && (
        <ErrorState error={records.error} onRetry={() => void records.refetch()} />
      )}
      {!records.isError && (
        <PageSection
          title="Xodimlar bo‘yicha natijalar"
          description="Har bir xodimning ish vaqti va maoshga ta’sir qilgan summalari."
        >
          <PayrollRecordTable rows={rows} loading={records.isLoading} />
        </PageSection>
      )}
      {rows.length > 0 && (
        <PageSection
          title="Maosh hisobi tafsiloti"
          description="Asosiy maosh, bonus, jarima va avans alohida ko‘rsatilgan."
        >
          <DataTable columns={detailColumns} rows={rows} caption="Maosh hisobi tafsiloti" />
        </PageSection>
      )}
    </Page>
  );
}
