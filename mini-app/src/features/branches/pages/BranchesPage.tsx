/**Branch management: list and authorized detail with geofences/policies.*/

import { MapPin, Plus, Store } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { toast } from "@/stores/ui";
import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { asRows } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { useAuthStore } from "@/stores/auth";
import { formatDistance, EMPTY_TEXT } from "@/utils/format";
import type { Branch } from "@/types/api";

export function BranchesPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: "", timezone: "Asia/Tashkent", address: "" });
  const queryClient = useQueryClient();
  // Employees never manage branches; backend rejects non-owners as well.
  const role = useAuthStore((s) => s.user?.role);
  const canCreateBranch = role !== "EMPLOYEE";
  const create = useMutation({
    mutationFn: () => branchesApi.create(form),
    onSuccess: () => {
      toast.success("Filial yaratildi");
      void queryClient.invalidateQueries({ queryKey: ["branches"] });
      setCreateOpen(false);
      setForm({ name: "", timezone: "Asia/Tashkent", address: "" });
    },
  });
  const branches = useQuery({ queryKey: ["branches", "list"], queryFn: () => branchesApi.list() });
  const detail = useQuery({
    queryKey: ["branches", "detail", selected],
    queryFn: () => branchesApi.detail(selected!),
    enabled: Boolean(selected),
  });
  // The API contract returns both collections, but an older/partial deployment may omit one.
  const geofences = detail.data?.geofences ?? [];
  const policy = detail.data?.policies?.[0];

  const columns: Column<Branch>[] = [
    {
      key: "name",
      header: "Filial",
      cell: (row) => <span className="font-semibold">{row.name}</span>,
    },
    {
      key: "timezone",
      header: "Vaqt mintaqasi",
      cell: (row) => <span className="font-mono text-label">{row.timezone}</span>,
    },
    { key: "employees", header: "Xodimlar", cell: (row) => row.employee_count ?? 0, numeric: true },
    {
      key: "geofences",
      header: "Geofenslar",
      cell: (row) => row.geofence_count ?? 0,
      numeric: true,
    },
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
      key: "action",
      header: "",
      cell: (row) => (
        <button
          className="inline-flex min-h-11 min-w-11 items-center justify-center text-label text-brand-600 hover:underline md:min-h-6 md:min-w-0"
          onClick={() => setSelected(row.id)}
        >
          Ko‘rish
        </button>
      ),
    },
  ];

  return (
    <section className="space-y-5">
      {canCreateBranch && (
        <div className="flex justify-end">
          <Button onClick={() => setCreateOpen(true)}>
            <Plus size={18} /> Yangi filial
          </Button>
        </div>
      )}
      {canCreateBranch && (
        <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="Yangi filial">
          <div className="space-y-3">
            <div>
              <Label htmlFor="branch-name">Nomi</Label>
              <Input
                id="branch-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="branch-tz">Vaqt mintaqasi</Label>
              <Input
                id="branch-tz"
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="branch-addr">Manzil</Label>
              <Input
                id="branch-addr"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <Button
              className="w-full"
              disabled={create.isPending || !form.name.trim()}
              onClick={() => create.mutate()}
            >
              {create.isPending ? "Saqlanmoqda…" : "Yaratish"}
            </Button>
          </div>
        </Dialog>
      )}
      <PageHeader
        title="Filiallar"
        description="Ruxsat doirasidagi filiallar, geofenslar va davomat siyosati."
      />

      {branches.isLoading && <LoadingState />}
      {branches.isError && (
        <ErrorState error={branches.error} onRetry={() => void branches.refetch()} />
      )}
      {!branches.isLoading && !branches.isError && !asRows(branches.data).length && (
        <EmptyState
          title="Filial yo‘q"
          description="Sizga filial biriktirilmagan."
          icon={<Store size={32} strokeWidth={1.75} />}
        />
      )}
      {asRows(branches.data).length > 0 && (
        <DataTable columns={columns} rows={asRows(branches.data)} />
      )}

      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} title="Filial tafsiloti">
        {detail.isLoading && <LoadingState />}
        {detail.data && (
          <div className="space-y-4">
            <div className="space-y-1 text-base">
              <p>
                <span className="text-ink-600">Nomi:</span> {detail.data.name}
              </p>
              <p>
                <span className="text-ink-600">Manzil:</span> {detail.data.address || EMPTY_TEXT}
              </p>
              <p>
                <span className="text-ink-600">Vaqt mintaqasi:</span>{" "}
                <span className="font-mono text-label">{detail.data.timezone}</span>
              </p>
              <p>
                <span className="text-ink-600">Xodimlar:</span> {detail.data.employee_count}
              </p>
            </div>
            <div>
              <h3 className="text-label font-semibold text-ink-600">Geofenslar</h3>
              <ul className="mt-2 space-y-2">
                {geofences.map((gf) => (
                  <li
                    key={gf.id}
                    className="flex items-center justify-between gap-2 rounded-input bg-mist p-3 text-label"
                  >
                    <span className="flex items-center gap-2">
                      <MapPin size={16} /> {gf.name}
                    </span>
                    <span className="font-mono">{formatDistance(String(gf.radius_meters))}</span>
                  </li>
                ))}
                {!geofences.length && <li className="text-base text-ink-600">Geofens yo‘q.</li>}
              </ul>
            </div>
            <div>
              <h3 className="text-label font-semibold text-ink-600">Davomat siyosati</h3>
              <p className="mt-1 text-base text-ink-600">
                {policy
                  ? `Kechikish ${policy.grace_period_minutes} daqiqa · GPS: ${policy.require_gps ? "talab qilinadi" : "talab qilinmaydi"}`
                  : "Siyosat belgilanmagan."}
              </p>
            </div>
          </div>
        )}
      </Dialog>
    </section>
  );
}
