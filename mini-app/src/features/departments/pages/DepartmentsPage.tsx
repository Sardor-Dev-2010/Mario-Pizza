/**Department management: scoped list, create, edit and soft delete (Phase 22).*/

import { Building2, Plus } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { AnalyticsLink } from "@/features/analytics/components/AnalyticsLink";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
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

  const columns: Column<Department>[] = [
    {
      key: "name",
      header: "Bo‘lim",
      cell: (row) => (
        <div>
          <span className="font-semibold">{row.name}</span>
          {row.description && (
            <p className="truncate text-caption text-ink-600">{row.description}</p>
          )}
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
        <span className={row.is_active ? "text-ok" : "text-brand-600"}>
          {row.is_active ? "Faol" : "Faol emas"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      cell: (row) => (
        <div className="flex justify-end gap-3">
          <button
            className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
            onClick={() => openEdit(row)}
          >
            O‘zgartirish
          </button>
          {row.is_active && (
            <button
              className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
              onClick={() => setDeleting(row)}
            >
              O‘chirish
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <section className="space-y-5">
      <PageHeader
        title="Bo‘limlar"
        description="Filial bo‘yicha bo‘limlar, xodimlar soni va faollik holati."
        actions={
          <>
            <Button onClick={openCreate} type="button">
              <Plus size={18} /> Yangi bo‘lim
            </Button>
            <AnalyticsLink module="departments" />
          </>
        }
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="relative min-w-56 flex-1">
          <Label htmlFor="department-search">Qidirish</Label>
          <Input
            id="department-search"
            value={params.search ?? ""}
            onChange={(event) =>
              setParams((previous) => ({ ...previous, search: event.target.value, page: 1 }))
            }
            placeholder="Bo‘lim nomi yoki tavsifi"
            aria-label="Bo‘lim qidirish"
          />
        </div>
        <div>
          <Label htmlFor="department-branch">Filial bo‘yicha</Label>
          <Select
            id="department-branch"
            value={params.branch_id ?? ""}
            onChange={(event) =>
              setParams((previous) => ({
                ...previous,
                branch_id: event.target.value || undefined,
                page: 1,
              }))
            }
            className="w-48"
          >
            <option value="">Barchasi</option>
            {asRows(branches.data).map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="department-active">Faollik</Label>
          <Select
            id="department-active"
            value={params.is_active === undefined ? "" : String(params.is_active)}
            onChange={(event) =>
              setParams((previous) => ({
                ...previous,
                is_active: event.target.value === "" ? undefined : event.target.value === "true",
                page: 1,
              }))
            }
            className="w-36"
          >
            <option value="">Barchasi</option>
            <option value="true">Faol</option>
            <option value="false">Faol emas</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="department-ordering">Tartib</Label>
          <Select
            id="department-ordering"
            value={params.ordering ?? "name"}
            onChange={(event) =>
              setParams((previous) => ({ ...previous, ordering: event.target.value, page: 1 }))
            }
            className="w-44"
          >
            <option value="name">Nomi A dan Z ga</option>
            <option value="-name">Nomi Z dan A ga</option>
            <option value="-created_at">Yangi birinchi</option>
            <option value="created_at">Eski birinchi</option>
          </Select>
        </div>
      </div>

      {departments.isPending && <LoadingState label="Bo‘limlar yuklanmoqda…" />}
      {departments.isError && (
        <ErrorState error={departments.error} onRetry={() => void departments.refetch()} />
      )}
      {!departments.isPending && !departments.isError && !rows.length && (
        <EmptyState
          title="Bo‘lim topilmadi"
          description="Qidiruv yoki filtrlarni o‘zgartirib ko‘ring yoki yangi bo‘lim yarating."
          icon={<Building2 size={32} strokeWidth={1.75} />}
        />
      )}
      {rows.length > 0 && (
        <div className="space-y-3">
          <DataTable columns={columns} rows={rows} />
          {count > pageSize && (
            <div className="flex items-center justify-between gap-2">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setParams((previous) => ({ ...previous, page: page - 1 }))}
              >
                Oldingi
              </Button>
              <span className="text-label text-ink-600">
                {page} / {totalPages}
              </span>
              <Button
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => setParams((previous) => ({ ...previous, page: page + 1 }))}
              >
                Keyingi
              </Button>
            </div>
          )}
        </div>
      )}

      <Dialog
        open={createOpen || Boolean(editing)}
        onClose={closeDialogs}
        title={editing ? "Bo‘limni o‘zgartirish" : "Yangi bo‘lim"}
      >
        <div className="space-y-3">
          <div>
            <Label htmlFor="department-name">Nomi</Label>
            <Input
              id="department-name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="Masalan: Kechki smena"
            />
          </div>
          <div>
            <Label htmlFor="department-description">Tavsif</Label>
            <Input
              id="department-description"
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              placeholder="Ixtiyoriy tavsif"
            />
          </div>
          <div>
            <Label htmlFor="department-form-branch">Filial</Label>
            <Select
              id="department-form-branch"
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
            {isManager && (
              <p className="mt-1 text-caption text-ink-600">
                Menejer faqat o‘z filialida bo‘lim yarata oladi.
              </p>
            )}
          </div>
          {editing && (
            <div>
              <Label htmlFor="department-form-active">Faollik</Label>
              <Select
                id="department-form-active"
                value={form.is_active ? "true" : "false"}
                onChange={(event) => setForm({ ...form, is_active: event.target.value === "true" })}
              >
                <option value="true">Faol</option>
                <option value="false">Faol emas</option>
              </Select>
            </div>
          )}
          {formError && <FieldError message={formError} />}
          <Button
            className="w-full"
            type="button"
            disabled={saveDepartment.isPending}
            onClick={submit}
          >
            {saveDepartment.isPending ? "Saqlanmoqda…" : editing ? "Saqlash" : "Yaratish"}
          </Button>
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
    </section>
  );
}
