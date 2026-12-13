/**Unified finance history: salary, penalty, bonus and advance in one place (video section 6).*/

import { Coins, MinusCircle, Gift, Wallet } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { panelForRole } from "@/app/guards/panel";
import { compensationApi } from "@/features/compensation/api/compensation.api";
import { ADVANCE_STATUS_LABELS } from "@/features/advances/components/advanceLabels";
import { advancesApi } from "@/services/api/advances";
import { financeApi } from "@/services/api/finance";
import { toast } from "@/stores/ui";
import { statusLabel } from "@/utils/labels";
import { useAuthStore } from "@/stores/auth";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";

type FinanceType = "MAOSH" | "JARIMA" | "BONUS" | "AVANS";

interface FinanceRow {
  id: string;
  type: FinanceType;
  date: string;
  employee_name: string;
  amount: string;
  currency: string;
  description: string;
  status: string;
}

const TYPE_LABELS: Record<FinanceType, string> = {
  MAOSH: "Maosh",
  JARIMA: "Jarima",
  BONUS: "Bonus",
  AVANS: "Avans",
};

const FILTERS: Array<{ key: FinanceType | "HAMMASI"; label: string }> = [
  { key: "HAMMASI", label: "Hammasi" },
  { key: "MAOSH", label: "Maosh" },
  { key: "JARIMA", label: "Jarima" },
  { key: "BONUS", label: "Bonus" },
  { key: "AVANS", label: "Avans" },
];

function parseDate(value: string | null | undefined): string {
  if (!value) return "";
  return String(value).slice(0, 10);
}

export function FinancePage() {
  const user = useAuthStore((s) => s.user);
  const role = user?.role;
  const panel = panelForRole(role);
  const canSendTelegram = Boolean(user?.telegram_id);
  const [filter, setFilter] = useState<FinanceType | "HAMMASI">("HAMMASI");

  const download = async () => {
    try {
      const blob = await financeApi.downloadXlsx();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "moliya-hisoboti.xlsx";
      link.click();
      URL.revokeObjectURL(url);
      toast.success("Excel hisobot yuklab olindi.");
    } catch {
      toast.error("Excel hisobot yuklab olinmadi.");
    }
  };

  const sendReport = useMutation({
    mutationFn: () => financeApi.sendToTelegram(),
    onSuccess: () => toast.success("Hisobot Telegramga yuborish uchun navbatga qo‘yildi."),
    onError: () => toast.error("Hisobot yuborilmadi. Telegram chat ID sini tekshiring."),
  });

  const records = useQuery({
    queryKey: ["finance", "payroll-records"],
    queryFn: () => compensationApi.records({ page_size: 100 }),
  });
  const adjustments = useQuery({
    queryKey: ["finance", "adjustments"],
    queryFn: () => compensationApi.adjustments({ page_size: 100 }),
  });
  const advances = useQuery({
    queryKey: ["finance", "advances"],
    queryFn: () => advancesApi.list({ page: 1, page_size: 100, ordering: "-advance_date" }),
  });

  const isLoading = records.isLoading || adjustments.isLoading || advances.isLoading;
  const isError = records.isError || adjustments.isError || advances.isError;
  const error = records.error ?? adjustments.error ?? advances.error;
  const refetch = () => {
    void records.refetch();
    void adjustments.refetch();
    void advances.refetch();
  };

  const rows: FinanceRow[] = [
    ...(records.data?.results ?? []).map((row) => ({
      id: `maosh-${row.id}`,
      type: "MAOSH" as const,
      // The snapshot does not always carry the period, so the real calculation
      // timestamp keeps otherwise identical salary rows distinguishable.
      date: parseDate(row.calculated_at),
      employee_name: row.employee_name,
      amount: row.net_amount,
      currency: row.currency,
      description: "Maosh (karta orqali)",
      status: statusLabel(row.status),
    })),
    ...(adjustments.data?.results ?? []).map((row) => ({
      id: `adjustment-${row.id}`,
      type: (row.adjustment_type === "BONUS" ? "BONUS" : "JARIMA") as FinanceType,
      date: parseDate(row.effective_date),
      employee_name: row.employee_name,
      amount: row.amount,
      currency: row.currency,
      description: row.reason,
      status: statusLabel(row.status),
    })),
    ...(advances.data && "results" in advances.data ? advances.data.results : []).map((row) => ({
      id: `advance-${row.id}`,
      type: "AVANS" as const,
      date: parseDate(row.advance_date),
      employee_name: row.employee_name,
      amount: row.amount,
      currency: row.currency,
      description: row.description || "Avans",
      status: ADVANCE_STATUS_LABELS[row.status] ?? row.status,
    })),
  ]
    .filter((row) => (filter === "HAMMASI" ? true : row.type === filter))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 100);

  return (
    <section className="space-y-5">
      <PageHeader
        title="Moliya"
        description="Maosh, avans, jarima va bonus bitta bo‘limda: barcha hisoblar va o‘zgarishlar tarixi saqlanadi."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void download()}
              className="flex min-h-11 items-center gap-2 rounded-btn border border-fog bg-white px-4 text-label font-semibold text-ink hover:bg-mist"
            >
              Excel yuklab olish
            </button>
            <div className="flex flex-col justify-center gap-1">
              <button
                type="button"
                onClick={() => sendReport.mutate()}
                disabled={sendReport.isPending || !canSendTelegram}
                title={canSendTelegram ? undefined : "Bu profilingizda Telegram chat ID yo‘q."}
                className="flex min-h-11 items-center gap-2 rounded-btn bg-indigo px-4 text-label font-semibold text-white disabled:bg-fog disabled:text-ink-600"
              >
                {sendReport.isPending ? "Yuborilmoqda…" : "Telegramga yuborish"}
              </button>
              {!canSendTelegram ? (
                <span className="text-caption text-ink-600">Telegram chat ID mavjud emas</span>
              ) : null}
            </div>
          </div>
        }
      />

      <div className="grid gap-3 md:grid-cols-2">
        <Link
          to={`/${panel}/compensation/adjustments`}
          className="flex min-h-11 items-center gap-3 rounded-card border border-fog bg-card p-4 text-label font-semibold text-ink hover:bg-mist"
        >
          <Gift size={20} strokeWidth={1.75} aria-hidden="true" /> Bonus va jarima qo‘shish
        </Link>
        <Link
          to={`/${panel}/payroll`}
          className="flex min-h-11 items-center gap-3 rounded-card border border-fog bg-card p-4 text-label font-semibold text-ink hover:bg-mist"
        >
          <Wallet size={20} strokeWidth={1.75} aria-hidden="true" /> Maosh va avans berish
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Hisobotlar</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Hisobot turi bo‘yicha filtr"
          >
            {FILTERS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                aria-pressed={filter === item.key}
                className={`min-h-11 rounded-btn px-4 text-label font-semibold ${
                  filter === item.key
                    ? "bg-indigo text-white"
                    : "bg-mist text-ink-600 hover:bg-powder"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {isLoading && <LoadingState label="Moliya hisobotlari yuklanmoqda…" />}
          {isError && <ErrorState error={error} onRetry={refetch} />}
          {!isLoading && !isError && rows.length === 0 && (
            <EmptyState
              title="Hisobot topilmadi"
              description="Maosh, avans, bonus yoki jarima yozuvi paydo bo‘lganda shu yerda ko‘rinadi."
              icon={<Coins size={32} strokeWidth={1.75} />}
            />
          )}
          {rows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-label">
                <thead>
                  <tr className="border-b border-fog text-left text-caption text-ink-600">
                    <th scope="col" className="py-2 pr-3">
                      Hisobot turi
                    </th>
                    <th scope="col" className="py-2 pr-3">
                      Sana
                    </th>
                    <th scope="col" className="py-2 pr-3">
                      Xodim
                    </th>
                    <th scope="col" className="py-2 pr-3">
                      Miqdor
                    </th>
                    <th scope="col" className="py-2 pr-3">
                      Holat
                    </th>
                    <th scope="col" className="py-2">
                      Izoh
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-b border-fog">
                      <td className="py-2 pr-3 font-semibold text-ink">
                        <span className="inline-flex items-center gap-2">
                          {row.type === "JARIMA" ? (
                            <MinusCircle size={15} aria-hidden="true" />
                          ) : null}
                          {TYPE_LABELS[row.type]}
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-ink-600">{row.date || "—"}</td>
                      <td className="py-2 pr-3">{row.employee_name || "—"}</td>
                      <td className="py-2 pr-3 font-semibold tabular-nums text-ink">
                        {Number(row.amount).toLocaleString("uz-UZ")} {row.currency}
                      </td>
                      <td className="py-2 pr-3 text-ink-600">{row.status}</td>
                      <td className="py-2 text-ink-600">{row.description || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-caption text-ink-600">
            Faqat tizimda saqlangan yozuvlar ko‘rsatiladi. Maosh summasi hisoblash qoidalari
            o‘zgartirilmagan; bu sahifa faqat umumiy ko‘rinish va tarix.
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
