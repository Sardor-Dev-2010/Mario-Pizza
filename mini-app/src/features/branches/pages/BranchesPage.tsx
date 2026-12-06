/**Branch management: list and authorized detail with geofences/policies.*/

import { MapPin, Store } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { Dialog } from "@/components/ui/dialog";
import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { asRows } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { formatDistance } from "@/utils/format";
import type { Branch } from "@/types/api";

export function BranchesPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const branches = useQuery({ queryKey: ["branches", "list"], queryFn: () => branchesApi.list() });
  const detail = useQuery({
    queryKey: ["branches", "detail", selected],
    queryFn: () => branchesApi.detail(selected!),
    enabled: Boolean(selected),
  });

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
          className="text-label text-brand-600 hover:underline"
          onClick={() => setSelected(row.id)}
        >
          Ko‘rish
        </button>
      ),
    },
  ];

  return (
    <section className="space-y-5">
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
                <span className="text-ink-600">Manzil:</span> {detail.data.address || "—"}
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
                {detail.data.geofences.map((gf) => (
                  <li
                    key={gf.id}
                    className="flex items-center justify-between gap-2 rounded-input bg-neutral-100 p-3 text-label"
                  >
                    <span className="flex items-center gap-2">
                      <MapPin size={16} /> {gf.name}
                    </span>
                    <span className="font-mono">{formatDistance(String(gf.radius_meters))}</span>
                  </li>
                ))}
                {!detail.data.geofences.length && (
                  <li className="text-base text-ink-600">Geofens yo‘q.</li>
                )}
              </ul>
            </div>
            <div>
              <h3 className="text-label font-semibold text-ink-600">Davomat siyosati</h3>
              <p className="mt-1 text-base text-ink-600">
                {detail.data.policies[0]
                  ? `Kechikish ${detail.data.policies[0].grace_period_minutes} daqiqa · GPS: ${detail.data.policies[0].require_gps ? "talab qilinadi" : "talab qilinmaydi"}`
                  : "Siysat belgilanmagan."}
              </p>
            </div>
          </div>
        )}
      </Dialog>
    </section>
  );
}
