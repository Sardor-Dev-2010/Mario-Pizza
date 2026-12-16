/**Employee 360 profile page: header, overview, histories and permitted editing.*/

import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { panelForRole } from "@/app/guards/panel";
import { PageHeader } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatDate, monthBounds, todayIso } from "@/utils/format";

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
    <Page>
      <PageHeader
        title="Xodim profili"
        description="Shaxsiy ma’lumotlar, ish ko‘rsatkichlari va faoliyat tarixi."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/${panel}/employees`}
              className="inline-flex min-h-11 items-center gap-2 rounded-btn border border-fog bg-white px-5 text-[15px] font-semibold text-ink transition-colors duration-brand hover:bg-mist"
            >
              <ArrowLeft size={18} aria-hidden="true" /> Ro‘yxatga qaytish
            </Link>
            {permissions.canChangeRole && (
              <Button variant="secondary" onClick={() => setRoleOpen(true)}>
                Rolni o‘zgartirish
              </Button>
            )}
          </div>
        }
      />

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

      <div className="flex flex-wrap items-end gap-3 rounded-card border border-fog bg-white p-4 shadow-1">
        <div className="mr-auto min-w-0">
          <p className="text-label text-ink-600">Ko‘rib chiqilayotgan davr</p>
          <p className="mt-0.5 truncate text-base font-semibold text-ink">
            {formatDate(period.date_from)} – {formatDate(period.date_to)}
          </p>
        </div>
        <Field label="Boshlanish" htmlFor="period-from">
          <Input
            type="date"
            value={period.date_from}
            onChange={(event) =>
              setPeriod((previous) => ({ ...previous, date_from: event.target.value }))
            }
          />
        </Field>
        <Field label="Tugash" htmlFor="period-to">
          <Input
            type="date"
            value={period.date_to}
            onChange={(event) =>
              setPeriod((previous) => ({ ...previous, date_to: event.target.value }))
            }
          />
        </Field>
      </div>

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
    </Page>
  );
}
