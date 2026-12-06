/**Payroll detail: employee-level snapshot rows for one period.*/

import { useParams } from "react-router-dom";

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/feedback";

import { PayrollRecordTable } from "../components/CompensationComponents";
import { usePayrollRecords } from "../hooks/compensation.queries";

export function PayrollDetailPage() {
  const { periodId = "" } = useParams();
  const records = usePayrollRecords({ payroll_period_id: periodId, page_size: 100 });

  return (
    <section className="space-y-5">
      <PageHeader
        title="Maosh tafsiloti"
        description="Saqlangan hisoblash snapshotlari; yopilgan davr qayta hisoblanmaydi."
      />
      <Card>
        <CardHeader>
          <CardTitle>Xodimlar bo‘yicha natijalar</CardTitle>
        </CardHeader>
        <CardContent>
          {records.isLoading && <LoadingState />}
          {records.isError && (
            <ErrorState error={records.error} onRetry={() => void records.refetch()} />
          )}
          {records.data && <PayrollRecordTable rows={records.data.results} />}
        </CardContent>
      </Card>
    </section>
  );
}
