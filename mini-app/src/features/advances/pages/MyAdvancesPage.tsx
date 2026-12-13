/**Employee self-service advances: own history, cancel pending/approved (Phase 22).*/

import { Wallet } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Input, Label, Select } from "@/components/ui/input";
import { asRows, useDebounced } from "@/hooks";
import { advancesApi, type AdvanceParams } from "@/services/api/advances";
import { errorMessage } from "@/services/api/client";
import { toast } from "@/stores/ui";
import type { Advance } from "@/types/api";
import { formatMoney } from "@/utils/format";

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
    <section className="space-y-5">
      <PageHeader
        title="Mening avanslarim"
        description="Sizning avans so‘rovlaringiz va ularning holati."
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="relative min-w-56 flex-1">
          <Label htmlFor="my-advance-search">Qidirish</Label>
          <Input
            id="my-advance-search"
            value={params.search ?? ""}
            onChange={(event) =>
              setParams((previous) => ({ ...previous, search: event.target.value, page: 1 }))
            }
            placeholder="Sabab bo‘yicha"
            aria-label="Avanslarni qidirish"
          />
        </div>
        <div>
          <Label htmlFor="my-advance-status">Holat</Label>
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
            className="w-44"
          >
            <option value="">Barchasi</option>
            {Object.entries(ADVANCE_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="my-advance-from">Dan</Label>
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
        </div>
        <div>
          <Label htmlFor="my-advance-to">Gacha</Label>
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
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Avanslarim</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {advances.isPending && <LoadingState label="Avanslar yuklanmoqda…" />}
          {advances.isError && (
            <ErrorState error={advances.error} onRetry={() => void advances.refetch()} />
          )}
          {!advances.isPending && !advances.isError && !rows.length && (
            <EmptyState
              title="Hali avanslar yo‘q"
              description="Avans so‘rovlari yuborilganda shu yerda ko‘rinadi. Hozircha avans so‘rovi faqat menejer yoki biznes egasi tomonidan beriladi."
              icon={<Wallet size={32} strokeWidth={1.75} />}
            />
          )}
          {rows.length > 0 && (
            <ul className="space-y-3">
              {rows.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-powder bg-white p-4"
                >
                  <div>
                    <p className="font-semibold tabular-nums">
                      {formatMoney(row.amount, row.currency)}
                    </p>
                    <p className="text-caption text-ink-600">
                      {row.advance_date}
                      {row.description ? ` · ${row.description}` : ""}
                    </p>
                    {row.has_payroll_deduction && (
                      <p className="text-caption text-ink-600">
                        Payroll: {row.payroll_period_label ?? "chegirma yaratildi"}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <AdvanceStatusBadge status={row.status} />
                    {(row.status === "PENDING" || row.status === "APPROVED") && (
                      <button
                        className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
                        onClick={() => setCancelling(row)}
                      >
                        Bekor qilish
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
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
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        onConfirm={() => {
          if (cancelling) cancelAdvance.mutate(cancelling.id);
        }}
        title="Avansni bekor qilish"
        description={`${cancelling?.advance_date ?? ""}, ${cancelling?.amount ?? ""} ${cancelling?.currency ?? ""} avans so‘rovi bekor qilinadi. Bu amalni ortga qaytarib bo‘lmaydi.`}
        confirmLabel="Ha, bekor qilish"
        destructive
      />
    </section>
  );
}
