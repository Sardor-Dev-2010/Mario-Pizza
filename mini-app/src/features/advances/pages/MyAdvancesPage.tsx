/**Employee self-service advances: own history, cancel pending/approved, mobile-first.*/

import { Banknote, Search } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Page, PageSection } from "@/components/layout/page";
import { PageHeader } from "@/components/data-display";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { Input, Label, Select } from "@/components/ui/input";
import { DataRow } from "@/features/employee/components/MobileUI";
import { asRows, useDebounced } from "@/hooks";
import { advancesApi, type AdvanceParams } from "@/services/api/advances";
import { errorMessage } from "@/services/api/client";
import { toast } from "@/stores/ui";
import type { Advance } from "@/types/api";
import { formatDate, formatMoney } from "@/utils/format";

import { AdvanceStatusBadge } from "../components/advanceBadges";
import { ADVANCE_STATUS_LABELS } from "../components/advanceLabels";

export function MyAdvancesPage() {
  const queryClient = useQueryClient();
  const [params, setParams] = useState<AdvanceParams>({
    page: 1,
    page_size: 10,
    ordering: "-advance_date",
  });
  const [cancelling, setCancelling] = useState<Advance | null>(null);

  const debouncedSearch = useDebounced(params.search ?? "", 300);
  const advances = useQuery({
    queryKey: ["advances", "mine", { ...params, search: debouncedSearch || undefined }],
    queryFn: () => advancesApi.list({ ...params, search: debouncedSearch || undefined }),
  });

  const cancelAdvance = useMutation({
    mutationFn: (id: string) => advancesApi.act(id, "cancel"),
    onSuccess: () => {
      toast.success("Avans so‘rovi bekor qilindi");
      void queryClient.invalidateQueries({ queryKey: ["advances"] });
      setCancelling(null);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const rows = asRows(advances.data);
  const count = advances.data && !Array.isArray(advances.data) ? advances.data.count : 0;
  const pageSize = params.page_size ?? 10;
  const page = params.page ?? 1;
  const totalPages = Math.max(1, Math.ceil(count / pageSize));

  return (
    <Page>
      <PageHeader
        title="Mening avanslarim"
        description="Sizning avans so‘rovlaringiz va ularning holati."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Field would inject the id onto the wrapper div while the input keeps
            its own, producing a duplicate id; label the input directly instead. */}
        <div className="min-w-0">
          <Label htmlFor="my-advance-search">Qidirish</Label>
          <div className="relative">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"
            />
            <Input
              id="my-advance-search"
              value={params.search ?? ""}
              onChange={(event) =>
                setParams((previous) => ({ ...previous, search: event.target.value, page: 1 }))
              }
              placeholder="Sabab bo‘yicha…"
              className="pl-9"
            />
          </div>
        </div>
        <Field label="Holat" htmlFor="my-advance-status">
          <Select
            id="my-advance-status"
            value={params.status ?? ""}
            onChange={(event) =>
              setParams((previous) => ({
                ...previous,
                status: event.target.value || undefined,
                page: 1,
              }))
            }
          >
            <option value="">Barchasi</option>
            {Object.entries(ADVANCE_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Dan" htmlFor="my-advance-from">
          <Input
            id="my-advance-from"
            type="date"
            value={params.date_from ?? ""}
            onChange={(event) =>
              setParams((previous) => ({
                ...previous,
                date_from: event.target.value || undefined,
                page: 1,
              }))
            }
          />
        </Field>
        <Field label="Gacha" htmlFor="my-advance-to">
          <Input
            id="my-advance-to"
            type="date"
            value={params.date_to ?? ""}
            onChange={(event) =>
              setParams((previous) => ({
                ...previous,
                date_to: event.target.value || undefined,
                page: 1,
              }))
            }
          />
        </Field>
      </div>

      <PageSection title="Avanslarim">
        {!advances.isPending && !advances.isError && !rows.length ? (
          <EmptyState
            title="Hali avanslar yo‘q"
            description="Avans so‘rovlari yuborilganda shu yerda ko‘rinadi. Hozircha avans so‘rovi faqat menejer yoki biznes egasi tomonidan beriladi."
            icon={<Banknote size={32} strokeWidth={1.75} aria-hidden="true" />}
          />
        ) : (
          <Card>
            <CardContent>
              {advances.isPending && <LoadingState label="Avanslar yuklanmoqda…" />}
              {advances.isError && (
                <ErrorState error={advances.error} onRetry={() => void advances.refetch()} />
              )}
              {rows.length > 0 && (
                <ul className="space-y-3">
                  {rows.map((row) => (
                    <DataRow
                      key={row.id}
                      icon={Banknote}
                      title={formatMoney(row.amount, row.currency)}
                      subtitle={[
                        formatDate(row.advance_date),
                        row.description,
                        row.has_payroll_deduction
                          ? `Oylik: ${row.payroll_period_label ?? "chegirma yaratildi"}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      trailing={<AdvanceStatusBadge status={row.status} />}
                      action={
                        (row.status === "PENDING" || row.status === "APPROVED") && (
                          <Button variant="secondary" size="sm" onClick={() => setCancelling(row)}>
                            Bekor qilish
                          </Button>
                        )
                      }
                    />
                  ))}
                </ul>
              )}
              {count > pageSize && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <Button
                    variant="secondary"
                    className="flex-1"
                    disabled={page <= 1}
                    onClick={() => setParams((previous) => ({ ...previous, page: page - 1 }))}
                  >
                    Oldingi
                  </Button>
                  <span className="shrink-0 text-label tabular-nums text-ink-600">
                    {page} / {totalPages}
                  </span>
                  <Button
                    variant="secondary"
                    className="flex-1"
                    disabled={page >= totalPages}
                    onClick={() => setParams((previous) => ({ ...previous, page: page + 1 }))}
                  >
                    Keyingi
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </PageSection>

      <ConfirmDialog
        open={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        onConfirm={() => {
          if (cancelling) cancelAdvance.mutate(cancelling.id);
        }}
        title="Avansni bekor qilish"
        description={`${formatDate(cancelling?.advance_date)} · ${formatMoney(cancelling?.amount, cancelling?.currency)} avans so‘rovi bekor qilinadi. Bu amalni ortga qaytarib bo‘lmaydi.`}
        confirmLabel="Ha, bekor qilish"
        destructive
      />
    </Page>
  );
}
