/**OWNER audit history — real append-only AuditLog API, OWNER-only.*/

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Input, Label } from "@/components/ui/input";
import { api } from "@/services/api/client";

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
              value={params.action ?? ""}
              onChange={(e) => setParams({ ...params, action: e.target.value || undefined })}
            />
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
                  <span className="text-ink">{row.action}</span>
                  <span className="text-ink-600">
                    {row.entity_type} · {row.actor_name ?? "tizim"} · {row.created_at}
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
