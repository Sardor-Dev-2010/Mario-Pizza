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
      {records.data && records.data.results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Maosh hisobi tafsiloti</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-base">
              <thead>
                <tr className="border-b border-fog text-caption text-ink-600">
                  <th className="py-2">Xodim</th>
                  <th className="py-2">Asosiy summa</th>
                  <th className="py-2">Bonus</th>
                  <th className="py-2">Jarima</th>
                  <th className="py-2">Avans</th>
                  <th className="py-2">Boshqa chegirma</th>
                  <th className="py-2">Jami chegirma</th>
                  <th className="py-2">Jami hisoblangan</th>
                  <th className="py-2">Qo‘lga tegadi</th>
                </tr>
              </thead>
              <tbody>
                {records.data.results.map((record) => {
                  const details = record.calculation_details;
                  const num = (key: string) => String(details[key] ?? "0.00");
                  return (
                    <tr key={record.id} className="border-b border-powder">
                      <td className="py-2 font-semibold">{record.employee_name}</td>
                      <td className="py-2 tabular-nums">{num("salary_amount")}</td>
                      <td className="py-2 tabular-nums">{record.bonus_total}</td>
                      <td className="py-2 tabular-nums">{num("penalty_total")}</td>
                      <td className="py-2 tabular-nums">{num("advance_deduction_total")}</td>
                      <td className="py-2 tabular-nums">{num("other_deduction_total")}</td>
                      <td className="py-2 tabular-nums">{record.deduction_total}</td>
                      <td className="py-2 tabular-nums">{record.gross_amount}</td>
                      <td className="py-2 font-semibold tabular-nums">{record.net_amount}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
