/**OWNER audit history, real append-only AuditLog API, OWNER-only.*/

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Input, Label } from "@/components/ui/input";
import { api } from "@/services/api/client";
import { formatDateTime } from "@/utils/format";
import { auditActionLabel } from "@/utils/labels";

interface AuditRow {
  id: string;
  actor_name: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  branch: string | null;
  created_at: string;
}

export function OwnerAuditLogsPage() {
  const [params, setParams] = useState<{ action?: string; date_from?: string; date_to?: string }>(
    {},
  );
  const query = useQuery({
    queryKey: ["owner", "audit", params],
    queryFn: () => api.get<{ results: AuditRow[] }>("/audit/", { params }),
  });
  // Real action keys from the append-only log, used as filter suggestions.
  const actions = useQuery({
    queryKey: ["owner", "audit", "action-options"],
    queryFn: () => api.get<{ results: AuditRow[] }>("/audit/", { params: { page_size: 100 } }),
  });
  const actionOptions = [...new Set((actions.data?.results ?? []).map((row) => row.action))].sort();

  return (
    <section className="space-y-5">
      <PageHeader
        title="Audit tarixi"
        description="Tizimdagi muhim harakatlar (o‘zgartirib bo‘lmaydi)."
      />
      <Card>
        <CardHeader>
          <CardTitle>Filtrlar</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="audit-action">Amal</Label>
            <Input
              id="audit-action"
              list="audit-action-options"
              placeholder="Masalan: auth.password.login"
              aria-describedby="audit-action-help"
              value={params.action ?? ""}
              onChange={(e) => setParams({ ...params, action: e.target.value || undefined })}
            />
            <datalist id="audit-action-options">
              {actionOptions.map((action) => (
                <option key={action} value={action} />
              ))}
            </datalist>
            <p id="audit-action-help" className="mt-1 text-caption text-ink-600">
              Amal nomi to‘liq yoziladi. Pastdagi ro‘yxatdan tanlashingiz mumkin.
            </p>
          </div>
          <div>
            <Label htmlFor="audit-from">Sana boshidan</Label>
            <Input
              id="audit-from"
              type="date"
              value={params.date_from ?? ""}
              onChange={(e) => setParams({ ...params, date_from: e.target.value || undefined })}
            />
          </div>
          <div>
            <Label htmlFor="audit-to">Sana gacha</Label>
            <Input
              id="audit-to"
              type="date"
              value={params.date_to ?? ""}
              onChange={(e) => setParams({ ...params, date_to: e.target.value || undefined })}
            />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Hodisalar</CardTitle>
        </CardHeader>
        <CardContent>
          {query.isPending && <LoadingState label="Audit yuklanmoqda…" />}
          {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
          {query.data && query.data.results.length === 0 && (
            <EmptyState
              title="Hodisa yo‘q"
              description="Tanlangan filtr bo‘yicha yozuv topilmadi."
            />
          )}
          {query.data && query.data.results.length > 0 && (
            <ul className="divide-y divide-fog">
              {query.data.results.map((row) => (
                <li key={row.id} className="flex flex-wrap justify-between gap-2 py-3 text-label">
                  <span className="text-ink" title={row.action}>
                    {auditActionLabel(row.action)}
                  </span>
                  <span className="text-ink-600">
                    {row.entity_type} · {row.actor_name ?? "tizim"} ·{" "}
                    {formatDateTime(row.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
