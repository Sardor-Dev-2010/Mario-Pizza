/**Shift schedules: employee calendar/list and manager assignment form.*/

import { CalendarDays, Moon, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, FieldError, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/data-display";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { asRows, useDebounced } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { employeesApi } from "@/services/api/employees";
import { shiftsApi, type ShiftCreateRequest } from "@/services/api/shifts";
import { errorMessage } from "@/services/api/client";
import { toast } from "@/stores/ui";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";
import { formatLongDate, formatTime } from "@/utils/format";
import type { Shift } from "@/types/api";
import { isManagerRole } from "@/types/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";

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
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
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

  if (shifts.isLoading) return <LoadingState label="Smenalar yuklanmoqda…" />;
  if (shifts.isError)
    return <ErrorState error={shifts.error} onRetry={() => void shifts.refetch()} />;

  const rows = asRows(shifts.data);
  const grouped = rows.reduce<Record<string, Shift[]>>((acc, shift) => {
    const key = shift.start.slice(0, 10);
    (acc[key] ??= []).push(shift);
    return acc;
  }, {});

  return (
    <section className="space-y-5">
      <PageHeader
        title={isManager ? "Smenalar" : "Mening smenalarim"}
        description="Oylik ish jadvali va smena tafsilotlari."
        actions={
          isManager ? (
            <Button onClick={() => setCreating(true)}>
              <Plus size={18} /> Smena qo‘shish
            </Button>
          ) : undefined
        }
      />

      <div className="flex items-center gap-2">
        <Label htmlFor="month">Oy</Label>
        <Input
          id="month"
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="max-w-48"
        />
      </div>

      {!rows.length ? (
        <EmptyState
          title="Smena yo‘q"
          description="Ushbu oy uchun rejalashtirilgan smena topilmadi."
          icon={<CalendarDays size={32} strokeWidth={1.75} />}
          action={
            isManager ? (
              <Button onClick={() => setCreating(true)}>
                <Plus size={18} /> Smena qo‘shish
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([day, items]) => (
              <Card key={day}>
                <CardHeader>
                  <CardTitle>{formatLongDate(`${day}T00:00:00`)}</CardTitle>
                  <span className="text-caption text-ink-600">{items.length} smena</span>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y divide-line">
                    {items.map((shift) => (
                      <li
                        key={shift.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                      >
                        <div>
                          <p className="font-semibold text-ink">
                            {isManager ? shift.employee_name : (shift.template_name ?? "Smena")}
                          </p>
                          <StatusBadge tone={shift.status === "SCHEDULED" ? "present" : "off"}>
                            {shift.status === "SCHEDULED" ? "Rejalashtirilgan" : "Bekor qilingan"}
                          </StatusBadge>
                        </div>
                        <div className="flex items-center gap-3 font-mono text-label">
                          <span>
                            {formatTime(shift.start)} dan {formatTime(shift.end)} gacha
                          </span>
                          {shift.crosses_midnight && (
                            <Moon size={16} aria-label="Tungi smena" className="text-ink-600" />
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
        </div>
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
    </section>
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
      <form
        onSubmit={form.handleSubmit((values) => void mutation.mutateAsync(values))}
        className="space-y-3"
      >
        <div>
          <Label htmlFor="employee">Xodim</Label>
          <Select id="employee" {...form.register("employee_id")}>
            <option value="">Tanlang</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.full_name}
              </option>
            ))}
          </Select>
          <FieldError message={form.formState.errors.employee_id?.message} />
        </div>
        <div>
          <Label htmlFor="template">Shablon (ixtiyoriy)</Label>
          <Select id="template" {...form.register("template_id")}>
            <option value="">Tanlang</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <Label htmlFor="date">Sana</Label>
            <Input id="date" type="date" {...form.register("date")} />
            <FieldError message={form.formState.errors.date?.message} />
          </div>
          <div>
            <Label htmlFor="start">Boshlanishi</Label>
            <Input id="start" type="time" {...form.register("start_time")} />
          </div>
          <div>
            <Label htmlFor="end">Tugashi</Label>
            <Input id="end" type="time" {...form.register("end_time")} />
          </div>
        </div>
        <div>
          <Label htmlFor="notes">Izoh</Label>
          <Input id="notes" {...form.register("notes")} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Saqlanmoqda…" : "Saqlash"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
