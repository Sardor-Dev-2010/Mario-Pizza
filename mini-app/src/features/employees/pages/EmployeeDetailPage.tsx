/**Employee 360 profile: reference-style 7-tab detail panel with real backend data.*/

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, FileText, ListPlus } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { panelForRole } from "@/app/guards/panel";
import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tabs, type TabItem } from "@/components/ui/tabs";
import { tasksApi } from "@/features/tasks/api/tasks.api";
import type { TaskRow } from "@/features/tasks/types";
import { useAuthStore } from "@/stores/auth";
import { formatDate, formatDateTime, monthBounds, todayIso } from "@/utils/format";
import { buildXlsx, type CellValue } from "@/utils/xlsx";
import { saveFile } from "@/utils/download";
import { toast } from "@/stores/ui";
import { TelegramSendButton } from "@/features/reports/TelegramSendButton";
import { statusLabel } from "@/utils/labels";

import {
  EmployeeEditDialog,
  EmployeeRoleDialog,
  EmployeeStatusDialog,
} from "../components/EmployeeForms";
import { EmployeePasswordResetDialog } from "../components/EmployeePasswordResetDialog";
import { DeactivateEmployeeButton } from "../components/DeactivateEmployeeButton";
import { AssignTaskDialog } from "../components/AssignTaskDialog";
import { EmployeeFinancialSection } from "../components/EmployeeFinancialSection";
import { useEmployeePermissions } from "../hooks/useEmployeePermissions";
import {
  EmployeeHistorySections,
  type HistorySectionKey,
} from "../components/EmployeeHistorySections";
import { EmployeeOverviewCards, EmployeeProfileHeader } from "../components/EmployeeProfileHeader";
import { employeeApi } from "../api/employee.api";
import { useEmployeeOverview, useEmployeeProfile } from "../hooks/employee.queries";
import type { EmployeeAttendanceRow, EmployeeHistoryParams } from "../types";

const TAB_ITEMS: TabItem[] = [
  { value: "davomat", label: "Davomat" },
  { value: "statistika", label: "Statistika" },
  { value: "hisobotlar", label: "Hisobotlar" },
  { value: "ish-jadvali", label: "Ish jadvali" },
  { value: "tarix", label: "Tarix" },
  { value: "fayllar", label: "Xodim fayllari" },
  { value: "vazifalar", label: "Vazifalar" },
];

const taskColumns: Column<TaskRow>[] = [
  { key: "title", header: "Vazifa", cell: (row) => row.title },
  { key: "status", header: "Holat", cell: (row) => statusLabel(row.status) },
  { key: "due", header: "Muddat", hideOnMobile: true, cell: (row) => formatDate(row.due_at) },
];

export function EmployeeDetailPage() {
  const { employeeId = "" } = useParams();
  const profile = useEmployeeProfile(employeeId);
  const bounds = monthBounds();
  const [tab, setTab] = useState("davomat");
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [period, setPeriod] = useState({ date_from: bounds.from, date_to: todayIso() });
  const overview = useEmployeeOverview(employeeId, period);
  const permissions = useEmployeePermissions();
  const role = useAuthStore((s) => s.user?.role);
  const panel = panelForRole(role);
  const isOwner = role === "OWNER";
  const [editing, setEditing] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [assignTaskOpen, setAssignTaskOpen] = useState(false);
  const tasks = useQuery({
    queryKey: ["tasks", "employee", employeeId],
    queryFn: () => tasksApi.list({ employee_id: employeeId, page_size: 20 }),
    enabled: tab === "vazifalar" && Boolean(employeeId),
  });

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
  /**One employee, one period: header, period totals and every attendance row. */
  async function buildEmployeeWorkbook() {
    if (!employee) return null;
    try {
      const attendanceRows: EmployeeAttendanceRow[] = [];
      let page = 1;
      for (;;) {
        const response = await employeeApi.attendance(employeeId, {
          date_from: period.date_from,
          date_to: period.date_to,
          page,
          page_size: 100,
        });
        attendanceRows.push(...response.results);
        if (!response.next) break;
        page += 1;
      }
      const summary = overview.data;
      const branches = employee.memberships
        .filter((membership) => membership.is_active)
        .map((membership) => membership.branch_name)
        .join(", ");
      const rows: CellValue[][] = [
        ["Xodim hisoboti"],
        ["F.I.Sh.", employee.full_name],
        ["Telefon", employee.profile.phone],
        ["Rol", statusLabel(employee.role)],
        ["Lavozim", employee.profile.position],
        ["Filiallar", branches],
        ["Davr", `${formatDate(period.date_from)} – ${formatDate(period.date_to)}`],
        [],
        ["Davr ko‘rsatkichlari"],
        ["Ishlangan vaqt (daq)", Number(summary?.worked_minutes ?? 0)],
        ["Kechikish (daq)", Number(summary?.late_minutes ?? 0)],
        ["Davomat kunlari", summary?.attendance_days ?? 0],
        ["Kech kelishlar", summary?.late_arrivals ?? 0],
        ["Kelmaganlar", summary?.absence_count ?? 0],
        ["Tanaffus (daq)", Number(summary?.break_minutes ?? 0)],
        [],
        ["Davomat yozuvlari"],
        ["Sana", "Holat", "Keldi", "Ketdi", "Ishlangan (daq)", "Kechikish (daq)", "Tanaffus (daq)"],
        ...attendanceRows.map((row) => [
          formatDate(row.work_date),
          statusLabel(row.status),
          row.check_in ? formatDateTime(row.check_in) : "",
          row.check_out ? formatDateTime(row.check_out) : "",
          Number(row.worked_minutes),
          Number(row.late_minutes),
          Number(row.break_minutes),
        ]),
      ];
      return {
        blob: buildXlsx({ name: "Xodim hisoboti", headers: [], rows }),
        filename: `xodim-${employee.username}-${period.date_from}-${period.date_to}.xlsx`,
      };
    } catch {
      toast.error("Hisobot tayyorlanmadi. Qaytadan urinib ko‘ring.");
      return null;
    }
  }

  async function exportEmployeeReport() {
    setExporting(true);
    try {
      const file = await buildEmployeeWorkbook();
      if (!file) return;
      const result = await saveFile(file.blob, file.filename);
      if (result === "shared") toast.success("Excel hisobot ulashildi.");
      else if (result === "downloaded") toast.success("Excel hisobot yuklab olinmoqda.");
    } finally {
      setExporting(false);
    }
  }

  const history = (only: HistorySectionKey[]) => (
    <EmployeeHistorySections employeeId={employeeId} params={historyParams} only={only} />
  );

  return (
    <Page>
      <PageHeader
        title="Xodim profili"
        description="Bu yerdan xodimni topib, uning ish va maosh tarixini ko‘rasiz."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => setAssignTaskOpen(true)}>
              <ListPlus size={18} aria-hidden="true" /> Vazifa qo‘shish
            </Button>
            <TelegramSendButton build={buildEmployeeWorkbook} />
            <Button
              variant="secondary"
              loading={exporting}
              onClick={() => void exportEmployeeReport()}
            >
              <FileText size={18} aria-hidden="true" /> Hisobotni yuklab olish
            </Button>
            <Link
              to={`/${panel}/employees`}
              className="inline-flex min-h-11 items-center gap-2 rounded-btn border border-fog bg-white px-5 text-base font-semibold text-ink transition-colors duration-brand hover:bg-mist"
            >
              <ArrowLeft size={18} aria-hidden="true" /> Ro‘yxatga qaytish
            </Link>
            {permissions.canChangeRole && (
              <Button variant="secondary" onClick={() => setRoleOpen(true)}>
                Rolni o‘zgartirish
              </Button>
            )}
            {isOwner && employeeId !== useAuthStore.getState().user?.id && (
              <DeactivateEmployeeButton
                employeeId={employeeId}
                employeeName={employee.full_name}
                panel={panel}
              />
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
      <AssignTaskDialog
        open={assignTaskOpen}
        onClose={() => setAssignTaskOpen(false)}
        employeeId={employeeId}
        employeeName={employee.full_name}
        branchId={employee.branch_id ?? undefined}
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

      <Tabs
        idPrefix="employee"
        items={TAB_ITEMS}
        value={tab}
        onChange={setTab}
        ariaLabel="Xodim ma’lumotlari bo‘limlari"
        className="overflow-x-auto"
      />

      <div
        role="tabpanel"
        id={`employee-panel-${tab}`}
        aria-labelledby={`employee-tab-${tab}`}
        tabIndex={0}
      >
        {tab === "davomat" && history(["attendance"])}
        {tab === "statistika" && (
          <div className="space-y-4">
            {overview.isPending && <LoadingState label="Ko‘rsatkichlar hisoblanmoqda…" />}
            {overview.isError && (
              <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />
            )}
            {overview.data && <EmployeeOverviewCards overview={overview.data} />}
            {history(["productivity"])}
          </div>
        )}
        {tab === "hisobotlar" && <EmployeeFinancialSection employeeId={employeeId} />}
        {tab === "ish-jadvali" && history(["shifts"])}
        {tab === "tarix" && history(["breaks", "activity"])}
        {tab === "fayllar" && (
          <EmptyState
            title="Xodim fayllari yo‘q"
            description="Hujjatlar hali yuklanmagan. Fayl yuklash keyingi bosqichda qo‘shiladi."
            icon={<FileText size={20} aria-hidden="true" />}
          />
        )}
        {tab === "vazifalar" && (
          <DataTable
            loading={tasks.isLoading}
            columns={taskColumns}
            rows={tasks.data?.results ?? []}
            caption="Xodim vazifalari"
            empty={<EmptyState title="Vazifa yo‘q" description="Bu xodimga vazifa berilmagan." />}
          />
        )}
      </div>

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
