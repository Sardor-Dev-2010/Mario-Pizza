/**OWNER audit history: real append-only AuditLog API, OWNER-only.*/

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { api } from "@/services/api/client";
import { endpoints } from "@/services/api/endpoints";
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

interface AuditPage {
  results: AuditRow[];
  count: number;
  next: string | null;
}

const columns: Column<AuditRow>[] = [
  {
    key: "action",
    header: "Amal",
    cell: (row) => (
      <span className="font-semibold text-ink" title={row.action}>
        {auditActionLabel(row.action)}
      </span>
    ),
  },
  {
    key: "entity",
    header: "Obyekt",
    hideOnMobile: true,
    cell: (row) => (
      <span className="font-mono text-label text-ink-600">
        {row.entity_type}
        {row.entity_id ? ` · ${row.entity_id.slice(0, 8)}` : ""}
      </span>
    ),
  },
  { key: "actor", header: "Kim", cell: (row) => row.actor_name ?? "Tizim" },
  {
    key: "time",
    header: "Vaqt",
    className: "whitespace-nowrap",
    cell: (row) => formatDateTime(row.created_at),
  },
];

export function OwnerAuditLogsPage() {
  const [params, setParams] = useState<{ action?: string; date_from?: string; date_to?: string }>(
    {},
  );
  const [page, setPage] = useState(1);
  const updateParams = (patch: Partial<typeof params>) => {
    setParams((previous) => ({ ...previous, ...patch }));
    setPage(1);
  };
  const query = useQuery({
    queryKey: ["owner", "audit", params, page],
    queryFn: () =>
      api.get<AuditPage>(endpoints.audit.list, {
        params: { ...params, page },
      }),
  });
  const hasNext = Boolean(query.data?.next);
  // Real action keys from the append-only log, used as filter suggestions.
  const actions = useQuery({
    queryKey: ["owner", "audit", "action-options"],
    queryFn: () => api.get<AuditPage>(endpoints.audit.list, { params: { page_size: 100 } }),
  });
  const actionOptions = [...new Set((actions.data?.results ?? []).map((row) => row.action))].sort();

  return (
    <Page>
      <PageHeader
        title="Audit tarixi"
        description="Tizimdagi muhim harakatlar (o‘zgartirib bo‘lmaydi)."
      />
      <Card>
        <CardHeader>
          <CardTitle>Filtrlar</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <Field
            label="Amal"
            htmlFor="audit-action"
            hint="Amal nomi to‘liq yoziladi. Pastdagi ro‘yxatdan tanlashingiz mumkin."
          >
            <Input
              list="audit-action-options"
              placeholder="Masalan: auth.password.login…"
              value={params.action ?? ""}
              onChange={(e) => updateParams({ action: e.target.value || undefined })}
            />
          </Field>
          <Field label="Sana boshidan" htmlFor="audit-from">
            <Input
              type="date"
              value={params.date_from ?? ""}
              onChange={(e) => updateParams({ date_from: e.target.value || undefined })}
            />
          </Field>
          <Field label="Sana gacha" htmlFor="audit-to">
            <Input
              type="date"
              value={params.date_to ?? ""}
              onChange={(e) => updateParams({ date_to: e.target.value || undefined })}
            />
          </Field>
          <datalist id="audit-action-options">
            {actionOptions.map((action) => (
              <option key={action} value={action} />
            ))}
          </datalist>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Hodisalar</CardTitle>
          {query.data && (
            <span className="text-caption text-ink-600">{query.data.count} ta yozuv</span>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
          <DataTable
            columns={columns}
            rows={query.data?.results ?? []}
            loading={query.isPending}
            caption="Audit hodisalari"
            empty={
              <EmptyState
                bare
                title="Hodisa yo‘q"
                description="Tanlangan filtr bo‘yicha yozuv topilmadi."
              />
            }
          />
          <Pagination page={page} hasNext={hasNext} onChange={setPage} />
        </CardContent>
      </Card>
    </Page>
  );
}
