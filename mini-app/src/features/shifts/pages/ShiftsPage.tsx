/**Shift schedules: employee calendar/list and manager assignment form.*/

import { CalendarClock, CalendarDays, CheckCircle2, Moon, Plus, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { PageHeader } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { asRows, useDebounced } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { employeesApi } from "@/services/api/employees";
import { shiftsApi, type ShiftCreateRequest } from "@/services/api/shifts";
import { errorMessage } from "@/services/api/client";
import { toast } from "@/stores/ui";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";
import { currentMonthIso, formatDate, formatLongDate, formatTime } from "@/utils/format";
import type { Shift } from "@/types/api";
import { isManagerRole } from "@/types/api";

const schema = z.object({
  employee_id: z.string().min(1, "Xodim tanlanishi shart"),
  template_id: z.string().optional(),
  date: z.string().min(1, "Sana kiritilishi shart"),
  start_time: z.string().min(1),
  end_time: z.string().min(1),
  notes: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

export function ShiftsPage() {
  const role = useAuthStore((s) => s.user?.role);
  const activeBranch = useBranchStore((s) => s.activeBranchId);
  const isManager = isManagerRole(role);
  const [month, setMonth] = useState(() => currentMonthIso());
  const [creating, setCreating] = useState(false);
  const monthParam = useDebounced(month);
  const bounds = useMemo(() => {
    const [year, index] = monthParam.split("-").map(Number);
    const from = new Date(year, index - 1, 1);
    const to = new Date(year, index, 0);
    const iso = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { from: iso(from), to: iso(to) };
  }, [monthParam]);

  const shifts = useQuery({
    queryKey: ["shifts", "list", bounds.from, bounds.to, activeBranch],
    queryFn: () =>
      shiftsApi.list({
        date_from: bounds.from,
        date_to: bounds.to,
        branch_id: activeBranch ?? undefined,
        page_size: 100,
      }),
  });
  const employees = useQuery({
    queryKey: ["employees", "list"],
    queryFn: () => employeesApi.list({ page_size: 100 }),
    enabled: isManager,
  });
  const templates = useQuery({
    queryKey: ["shifts", "templates", activeBranch],
    queryFn: () => shiftsApi.templates(activeBranch ?? undefined),
    enabled: isManager,
  });
  const allBranches = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
    enabled: isManager,
  });

  const rows = asRows(shifts.data);
  const grouped = rows.reduce<Record<string, Shift[]>>((acc, shift) => {
    const key = shift.start.slice(0, 10);
    (acc[key] ??= []).push(shift);
    return acc;
  }, {});
  const days = Object.entries(grouped).sort(([a], [b]) => a.localeCompare(b));
  const scheduled = rows.filter((shift) => shift.status === "SCHEDULED").length;
  const cancelled = rows.length - scheduled;
  const hasRows = rows.length > 0;

  return (
    <Page>
      <PageHeader
        title={isManager ? "Smenalar" : "Mening smenalarim"}
        description="Oylik ish jadvali va smena tafsilotlari."
        actions={
          isManager ? (
            <Button onClick={() => setCreating(true)}>
              <Plus size={18} aria-hidden="true" /> Smena qo‘shish
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-end gap-3">
        <Field label="Oy" htmlFor="month" className="w-full sm:w-56">
          <Input
            id="month"
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
          />
        </Field>
        {hasRows && (
          <p className="pb-3 text-label tabular-nums text-ink-600">
            {formatDate(bounds.from)} – {formatDate(bounds.to)} · {rows.length} smena
          </p>
        )}
      </div>

      {shifts.isLoading && <LoadingState label="Smenalar yuklanmoqda…" />}
      {shifts.isError && <ErrorState error={shifts.error} onRetry={() => void shifts.refetch()} />}

      {!shifts.isLoading && !shifts.isError && !hasRows && (
        <EmptyState
          title="Smena yo‘q"
          description="Ushbu oy uchun rejalashtirilgan smena topilmadi."
          icon={<CalendarDays size={32} strokeWidth={1.75} aria-hidden="true" />}
          action={
            isManager ? (
              <Button onClick={() => setCreating(true)}>
                <Plus size={18} aria-hidden="true" /> Smena qo‘shish
              </Button>
            ) : undefined
          }
        />
      )}

      {!shifts.isLoading && !shifts.isError && hasRows && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatCard
              label="Jami smena"
              value={rows.length}
              icon={<CalendarDays size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Rejalashtirilgan"
              value={scheduled}
              tone="present"
              icon={<CheckCircle2 size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Bekor qilingan"
              value={cancelled}
              tone={cancelled > 0 ? "absent" : "neutral"}
              icon={<XCircle size={16} aria-hidden="true" />}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Oylik jadval</CardTitle>
              <span className="text-caption tabular-nums text-ink-600">{days.length} kun</span>
            </CardHeader>
            <CardContent className="divide-y divide-fog">
              {days.map(([day, items]) => (
                <section key={day} className="space-y-2 py-4 first:pt-0 last:pb-0">
                  <header className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="flex h-10 w-10 items-center justify-center rounded-input bg-mist text-sub font-bold tabular-nums text-ink"
                      >
                        {new Date(`${day}T00:00:00`).getDate()}
                      </span>
                      <div>
                        <h3 className="font-semibold text-ink">
                          {formatLongDate(`${day}T00:00:00`)}
                        </h3>
                        <p className="text-caption tabular-nums text-ink-600">
                          {items.length} smena
                        </p>
                      </div>
                    </div>
                  </header>
                  <ul className="divide-y divide-fog">
                    {items.map((shift) => (
                      <li
                        key={shift.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">
                            {isManager ? shift.employee_name : (shift.template_name ?? "Smena")}
                          </p>
                          {isManager && shift.template_name && (
                            <p className="text-caption text-ink-600">{shift.template_name}</p>
                          )}
                          {shift.notes && (
                            <p className="text-caption text-ink-600">{shift.notes}</p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="inline-flex items-center gap-1.5 font-mono text-label tabular-nums text-ink">
                            {formatTime(shift.start)}
                            <span aria-hidden="true" className="text-ink-500">
                              –
                            </span>
                            {formatTime(shift.end)}
                            {shift.crosses_midnight && (
                              <Moon
                                size={14}
                                aria-label="Tungi smena"
                                className="text-ink-600"
                                role="img"
                              />
                            )}
                          </span>
                          {shift.status === "SCHEDULED" ? (
                            <StatusBadge
                              tone="info"
                              icon={<CalendarClock size={14} aria-hidden="true" />}
                            >
                              Rejalashtirilgan
                            </StatusBadge>
                          ) : (
                            <StatusBadge tone="off" icon={<XCircle size={14} aria-hidden="true" />}>
                              Bekor qilingan
                            </StatusBadge>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </CardContent>
          </Card>
        </>
      )}

      {isManager && (
        <CreateShiftDialog
          open={creating}
          onClose={() => setCreating(false)}
          employees={asRows(employees.data)}
          templates={templates.data ?? []}
          branches={asRows(allBranches.data)}
          defaultBranch={activeBranch}
        />
      )}
    </Page>
  );
}

function CreateShiftDialog({
  open,
  onClose,
  employees,
  templates,
  branches,
  defaultBranch,
}: {
  open: boolean;
  onClose: () => void;
  employees: { id: string; full_name: string }[];
  templates: { id: string; name: string }[];
  branches: { id: string; name: string }[];
  defaultBranch: string | null;
}) {
  const client = useQueryClient();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      employee_id: "",
      template_id: "",
      date: "",
      start_time: "09:00",
      end_time: "18:00",
      notes: "",
    },
  });
  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      const start = new Date(`${values.date}T${values.start_time}:00`);
      const end = new Date(`${values.date}T${values.end_time}:00`);
      if (end <= start) end.setDate(end.getDate() + 1);
      const payload: ShiftCreateRequest = {
        branch_id: defaultBranch ?? branches[0]?.id ?? "",
        employee_id: values.employee_id,
        start: start.toISOString(),
        end: end.toISOString(),
        notes: values.notes,
      };
      if (values.template_id) payload.template_id = values.template_id;
      return shiftsApi.create(payload);
    },
    onSuccess: () => {
      toast.success("Smena yaratildi");
      void client.invalidateQueries({ queryKey: ["shifts"] });
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <Dialog open={open} onClose={onClose} title="Yangi smena">
      <form onSubmit={form.handleSubmit((values) => mutation.mutate(values))} className="space-y-3">
        <Field
          label="Xodim"
          htmlFor="employee"
          error={form.formState.errors.employee_id?.message}
          required
        >
          <Select {...form.register("employee_id")}>
            <option value="">Tanlang</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.full_name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Shablon (ixtiyoriy)" htmlFor="template">
          <Select {...form.register("template_id")}>
            <option value="">Tanlang</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Sana" htmlFor="date" error={form.formState.errors.date?.message} required>
            <Input type="date" {...form.register("date")} />
          </Field>
          <Field label="Boshlanishi" htmlFor="start">
            <Input type="time" {...form.register("start_time")} />
          </Field>
          <Field label="Tugashi" htmlFor="end">
            <Input type="time" {...form.register("end_time")} />
          </Field>
        </div>

        <Field label="Izoh" htmlFor="notes">
          <Input {...form.register("notes")} />
        </Field>

        <DialogFooter>
          <Button type="button" variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            Saqlash
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
