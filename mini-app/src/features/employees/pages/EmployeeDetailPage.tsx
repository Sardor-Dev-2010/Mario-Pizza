/**Employee 360 profile page: header, overview, histories and permitted editing.*/

import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { panelForRole } from "@/app/guards/panel";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { PageHeader } from "@/components/data-display";
import { monthBounds, todayIso } from "@/utils/format";

import {
  EmployeeEditDialog,
  EmployeeRoleDialog,
  EmployeeStatusDialog,
} from "../components/EmployeeForms";
import { EmployeePasswordResetDialog } from "../components/EmployeePasswordResetDialog";
import { EmployeeFinancialSection } from "../components/EmployeeFinancialSection";
import { useEmployeePermissions } from "../hooks/useEmployeePermissions";
import { useAuthStore } from "@/stores/auth";
import { EmployeeHistorySections } from "../components/EmployeeHistorySections";
import { EmployeeOverviewCards, EmployeeProfileHeader } from "../components/EmployeeProfileHeader";
import { useEmployeeOverview, useEmployeeProfile } from "../hooks/employee.queries";
import type { EmployeeHistoryParams } from "../types";

export function EmployeeDetailPage() {
  const { employeeId = "" } = useParams();
  const profile = useEmployeeProfile(employeeId);
  const bounds = monthBounds();
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [period, setPeriod] = useState({ date_from: bounds.from, date_to: todayIso() });
  const overview = useEmployeeOverview(employeeId, period);
  const permissions = useEmployeePermissions();
  const role = useAuthStore((s) => s.user?.role);
  const panel = panelForRole(role);
  const [editing, setEditing] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);

  if (profile.isPending) return <LoadingState label="Xodim profili yuklanmoqda…" />;
  if (profile.isError || !profile.data) {
    return <ErrorState error={profile.error} onRetry={() => void profile.refetch()} />;
  }

  const employee = profile.data;
  const historyParams: EmployeeHistoryParams = {
    date_from: period.date_from,
    date_to: period.date_to,
    page_size: 20,
  };

  return (
    <section className="space-y-5">
      <PageHeader
        title="Xodim profili"
        description="Shaxsiy ma’lumotlar, ish ko‘rsatkichlari va faoliyat tarixi."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/${panel}/employees`}>
              <Button variant="secondary">
                <ArrowLeft size={18} /> Ro‘yxatga qaytish
              </Button>
            </Link>
            {permissions.canChangeRole && (
              <Button variant="secondary" onClick={() => setRoleOpen(true)}>
                Rolni o‘zgartirish
              </Button>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="period-from" className="mb-1 block text-label text-ink-600">
            Boshlanish
          </label>
          <input
            id="period-from"
            type="date"
            value={period.date_from}
            onChange={(event) =>
              setPeriod((previous) => ({ ...previous, date_from: event.target.value }))
            }
            className="min-h-11 rounded-input border border-input bg-white px-3 text-base"
          />
        </div>
        <div>
          <label htmlFor="period-to" className="mb-1 block text-label text-ink-600">
            Tugash
          </label>
          <input
            id="period-to"
            type="date"
            value={period.date_to}
            onChange={(event) =>
              setPeriod((previous) => ({ ...previous, date_to: event.target.value }))
            }
            className="min-h-11 rounded-input border border-input bg-white px-3 text-base"
          />
        </div>
      </div>

      <EmployeeProfileHeader
        employee={employee}
        canEdit={permissions.canEdit}
        onEdit={() => setEditing(true)}
        onStatus={() => setStatusOpen(true)}
        onResetPassword={() => setResetPasswordOpen(true)}
      />
      <EmployeePasswordResetDialog
        employeeId={employeeId}
        employeeName={employee.full_name}
        open={resetPasswordOpen}
        onClose={() => setResetPasswordOpen(false)}
      />

      {overview.isPending && <LoadingState label="Ko‘rsatkichlar hisoblanmoqda..." />}
      {overview.isError && (
        <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />
      )}
      {overview.data && <EmployeeOverviewCards overview={overview.data} />}

      <EmployeeHistorySections employeeId={employeeId} params={historyParams} />
      {permissions.canEdit && <EmployeeFinancialSection employeeId={employeeId} />}

      {editing && (
        <EmployeeEditDialog employee={employee} open={editing} onClose={() => setEditing(false)} />
      )}
      {statusOpen && (
        <EmployeeStatusDialog
          employee={employee}
          open={statusOpen}
          onClose={() => setStatusOpen(false)}
        />
      )}
      {roleOpen && (
        <EmployeeRoleDialog
          employee={employee}
          open={roleOpen}
          onClose={() => setRoleOpen(false)}
        />
      )}
    </section>
  );
}
