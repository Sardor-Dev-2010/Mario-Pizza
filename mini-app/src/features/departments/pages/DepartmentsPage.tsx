/**Department management: scoped list, create, edit and soft delete (Phase 22).*/

import {
  ArrowDownWideNarrow,
  Building2,
  CheckCircle2,
  MinusCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { AnalyticsLink } from "@/features/analytics/components/AnalyticsLink";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogFooter } from "@/components/ui/dialog";
import { EmptyState, ErrorState } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { asRows, useDebounced } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { departmentsApi, type DepartmentParams } from "@/services/api/departments";
import { errorMessage } from "@/services/api/client";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/ui";
import type { Department } from "@/types/api";

interface DepartmentForm {
  name: string;
  description: string;
  branch: string;
  is_active: boolean;
}

const EMPTY_FORM: DepartmentForm = {
  name: "",
  description: "",
  branch: "",
  is_active: true,
};

export function DepartmentsPage() {
  const role = useAuthStore((s) => s.user?.role);
  const isManager = role === "MANAGER";
  const queryClient = useQueryClient();

  const [params, setParams] = useState<DepartmentParams>({
    page: 1,
    page_size: 20,
    ordering: "name",
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [deleting, setDeleting] = useState<Department | null>(null);
  const [form, setForm] = useState<DepartmentForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const debouncedSearch = useDebounced(params.search ?? "", 300);
  const departments = useQuery({
    queryKey: ["departments", "list", { ...params, search: debouncedSearch || undefined }],
    queryFn: () => departmentsApi.list({ ...params, search: debouncedSearch || undefined }),
  });
  const branches = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
  });

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ["departments"] });

  const saveDepartment = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        // Managers must bind a department to one of their own branches.
        branch: form.branch ? form.branch : null,
        is_active: form.is_active,
      };
      return editing ? departmentsApi.update(editing.id, payload) : departmentsApi.create(payload);
    },
    onSuccess: () => {
      toast.success(editing ? "Bo‘lim yangilandi" : "Bo‘lim yaratildi");
      invalidate();
      closeDialogs();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const removeDepartment = useMutation({
    mutationFn: (id: string) => departmentsApi.remove(id),
    onSuccess: () => {
      toast.success("Bo‘lim faol emas holatga o‘tkazildi");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  function closeDialogs(): void {
    setCreateOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
  }

  function openCreate(): void {
    setEditing(null);
    setForm({ ...EMPTY_FORM, branch: isManager ? (asRows(branches.data)[0]?.id ?? "") : "" });
    setFormError(null);
    setCreateOpen(true);
  }

  function openEdit(department: Department): void {
    setCreateOpen(false);
    setForm({
      name: department.name,
      description: department.description,
      branch: department.branch ?? "",
      is_active: department.is_active,
    });
    setFormError(null);
    setEditing(department);
  }

  function submit(): void {
    if (!form.name.trim()) {
      setFormError("Bo‘lim nomi majburiy.");
      return;
    }
    if (isManager && !form.branch) {
      setFormError("Menejer uchun filial majburiy.");
      return;
    }
    setFormError(null);
    saveDepartment.mutate();
  }

  const rows = asRows(departments.data);
  const count = departments.data && !Array.isArray(departments.data) ? departments.data.count : 0;
  const pageSize = params.page_size ?? 20;
  const page = params.page ?? 1;
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  const activityValue =
    params.is_active === undefined ? "all" : params.is_active ? "true" : "false";

  const columns: Column<Department>[] = [
    {
      key: "name",
      header: "Bo‘lim",
      cell: (row) => (
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-input bg-mist text-brand-600"
          >
            <Building2 size={16} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="block truncate font-semibold text-ink">{row.name}</span>
            {row.description && (
              <p className="truncate text-caption text-ink-600">{row.description}</p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "branch",
      header: "Filial",
      cell: (row) => row.branch_name ?? "Butun kompaniya",
    },
    { key: "employees", header: "Xodimlar", cell: (row) => row.employee_count, numeric: true },
    {
      key: "status",
      header: "Holat",
      cell: (row) => (
        <StatusBadge
          tone={row.is_active ? "present" : "off"}
          icon={
            row.is_active ? (
              <CheckCircle2 size={14} aria-hidden="true" />
            ) : (
              <MinusCircle size={14} aria-hidden="true" />
            )
          }
        >
          {row.is_active ? "Faol" : "Faol emas"}
        </StatusBadge>
      ),
    },
    {
      key: "actions",
      header: <span className="sr-only">Harakatlar</span>,
      cell: (row) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => openEdit(row)}>
            <Pencil size={14} aria-hidden="true" /> O‘zgartirish
          </Button>
          {row.is_active && (
            <Button
              variant="ghost"
              size="sm"
              className="text-absent hover:bg-absent-bg"
              onClick={() => setDeleting(row)}
            >
              <Trash2 size={14} aria-hidden="true" /> O‘chirish
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Bo‘limlar"
        description="Filial bo‘yicha bo‘limlar, xodimlar soni va faollik holati."
        actions={
          <>
            <Button onClick={openCreate} type="button">
              <Plus size={18} aria-hidden="true" /> Yangi bo‘lim
            </Button>
            <AnalyticsLink module="departments" />
          </>
        }
      />

      <div className="space-y-3 rounded-card border border-fog bg-white p-4 shadow-1">
        <div>
          <Label htmlFor="department-search">Qidirish</Label>
          <div className="relative">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500"
            />
            <Input
              id="department-search"
              value={params.search ?? ""}
              onChange={(event) =>
                setParams((previous) => ({ ...previous, search: event.target.value, page: 1 }))
              }
              placeholder="Bo‘lim nomi yoki tavsifi…"
              className="pl-9"
              aria-label="Bo‘lim qidirish"
            />
          </div>
        </div>
        <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_auto_auto]">
          <Field label="Filial bo‘yicha" htmlFor="department-branch">
            <Select
              value={params.branch_id ?? ""}
              onChange={(event) =>
                setParams((previous) => ({
                  ...previous,
                  branch_id: event.target.value || undefined,
                  page: 1,
                }))
              }
            >
              <option value="">Barchasi</option>
              {asRows(branches.data).map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="space-y-1">
            <span className="block text-label text-ink-600">Faollik</span>
            <SegmentedControl
              ariaLabel="Faollik bo‘yicha filtr"
              value={activityValue}
              onChange={(value) =>
                setParams((previous) => ({
                  ...previous,
                  is_active: value === "all" ? undefined : value === "true",
                  page: 1,
                }))
              }
              options={[
                { value: "all", label: "Barchasi" },
                { value: "true", label: "Faol" },
                { value: "false", label: "Faol emas" },
              ]}
            />
          </div>
          <Field label="Tartib" htmlFor="department-ordering">
            <Select
              value={params.ordering ?? "name"}
              onChange={(event) =>
                setParams((previous) => ({ ...previous, ordering: event.target.value, page: 1 }))
              }
            >
              <option value="name">Nomi A dan Z ga</option>
              <option value="-name">Nomi Z dan A ga</option>
              <option value="-created_at">Yangi birinchi</option>
              <option value="created_at">Eski birinchi</option>
            </Select>
          </Field>
        </div>
      </div>

      {departments.isError && (
        <ErrorState error={departments.error} onRetry={() => void departments.refetch()} />
      )}
      {!departments.isError && (
        <div className="space-y-3">
          <DataTable
            columns={columns}
            rows={rows}
            loading={departments.isPending}
            caption="Bo‘limlar ro‘yxati"
            empty={
              <EmptyState
                title="Bo‘lim topilmadi"
                description="Qidiruv yoki filtrlarni o‘zgartirib ko‘ring yoki yangi bo‘lim yarating."
                icon={<Building2 size={32} strokeWidth={1.75} aria-hidden="true" />}
              />
            }
          />
          {rows.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-label text-ink-600">
                <ArrowDownWideNarrow size={14} aria-hidden="true" />
                <span className="font-semibold tabular-nums text-ink">{count}</span> ta bo‘lim
              </span>
              <Pagination
                page={page}
                hasNext={page < totalPages}
                hasPrevious={page > 1}
                onChange={(next) => setParams((previous) => ({ ...previous, page: next }))}
                totalPages={totalPages}
              />
            </div>
          )}
        </div>
      )}

      <Dialog
        open={createOpen || Boolean(editing)}
        onClose={closeDialogs}
        title={editing ? "Bo‘limni o‘zgartirish" : "Yangi bo‘lim"}
      >
        <div className="space-y-4">
          <Field label="Nomi" htmlFor="department-name">
            <Input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="Masalan: Kechki smena…"
            />
          </Field>
          <Field label="Tavsif" htmlFor="department-description" hint="Ixtiyoriy.">
            <Input
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              placeholder="Ixtiyoriy tavsif…"
            />
          </Field>
          <Field
            label="Filial"
            htmlFor="department-form-branch"
            hint={isManager ? "Menejer faqat o‘z filialida bo‘lim yarata oladi." : undefined}
          >
            <Select
              value={form.branch}
              onChange={(event) => setForm({ ...form, branch: event.target.value })}
            >
              {!isManager && <option value="">Butun kompaniya</option>}
              {isManager && !form.branch && <option value="">Filial tanlang</option>}
              {asRows(branches.data).map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
          </Field>
          {editing && (
            <Field label="Faollik" htmlFor="department-form-active">
              <Select
                value={form.is_active ? "true" : "false"}
                onChange={(event) => setForm({ ...form, is_active: event.target.value === "true" })}
              >
                <option value="true">Faol</option>
                <option value="false">Faol emas</option>
              </Select>
            </Field>
          )}
          {formError && <FieldError message={formError} />}
          <DialogFooter className="mt-0">
            <Button variant="secondary" type="button" onClick={closeDialogs}>
              Bekor qilish
            </Button>
            <Button type="button" loading={saveDepartment.isPending} onClick={submit}>
              {editing ? "Saqlash" : "Yaratish"}
            </Button>
          </DialogFooter>
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) removeDepartment.mutate(deleting.id);
        }}
        title="Bo‘limni o‘chirish"
        description={`“${deleting?.name}” bo‘limi faol emas holatga o‘tkaziladi. Xodimlar bo‘limda qoladi, avtomatik biriktirilmaydi.`}
        confirmLabel="Ha, o‘chirish"
        destructive
      />
    </Page>
  );
}
