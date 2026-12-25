/**Unified finance history: salary, penalty, bonus and advance in one place (video section 6).*/

import {
  CheckCircle2,
  Clock3,
  Coins,
  Download,
  Gift,
  Info,
  MinusCircle,
  Send,
  Wallet,
  XCircle,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/feedback";
import { Pagination } from "@/components/ui/pagination";
import { compensationApi } from "@/features/compensation/api/compensation.api";
import { ADVANCE_STATUS_LABELS } from "@/features/advances/components/advanceLabels";
import { advancesApi } from "@/services/api/advances";
import { financeApi } from "@/services/api/finance";
import { toast } from "@/stores/ui";
import { formatDate, formatMoney } from "@/utils/format";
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
  tone: "present" | "late" | "absent" | "off" | "info";
}

/**One tone vocabulary for payroll, adjustment and advance statuses.*/
function statusTone(status: string): "present" | "late" | "absent" | "off" | "info" {
  const key = status.toUpperCase();
  if (["APPROVED", "PAID", "CLOSED", "ACTIVE"].includes(key)) return "present";
  if (["REJECTED", "CANCELLED", "FAILED"].includes(key)) return "absent";
  if (["PENDING", "PENDING_APPROVAL", "DRAFT", "REQUESTED"].includes(key)) return "late";
  if (key === "CALCULATED") return "info";
  return "off";
}

const TYPE_LABELS: Record<FinanceType, string> = {
  MAOSH: "Maosh",
  JARIMA: "Jarima",
  BONUS: "Bonus",
  AVANS: "Avans",
};

const TYPE_ICONS: Record<FinanceType, typeof Coins> = {
  MAOSH: Coins,
  JARIMA: MinusCircle,
  BONUS: Gift,
  AVANS: Wallet,
};

const TONE_ICONS = {
  present: <CheckCircle2 size={14} aria-hidden="true" />,
  late: <Clock3 size={14} aria-hidden="true" />,
  absent: <XCircle size={14} aria-hidden="true" />,
  off: <MinusCircle size={14} aria-hidden="true" />,
  info: <Info size={14} aria-hidden="true" />,
};

const columns: Column<FinanceRow>[] = [
  {
    key: "type",
    header: "Hisobot turi",
    cell: (row) => {
      const Icon = TYPE_ICONS[row.type];
      return (
        <span className="inline-flex items-center gap-2 font-semibold text-ink">
          <Icon size={15} aria-hidden="true" className="shrink-0 text-ink-600" />
          {TYPE_LABELS[row.type]}
        </span>
      );
    },
  },
  {
    key: "date",
    header: "Sana",
    cell: (row) => (
      <span className="tabular-nums">{row.date ? formatDate(row.date) : "Ko‘rsatilmagan"}</span>
    ),
  },
  {
    key: "employee",
    header: "Xodim",
    cell: (row) => (row.employee_name ? row.employee_name : "Ko‘rsatilmagan"),
  },
  {
    key: "amount",
    header: "Miqdor",
    cell: (row) => (
      <span className="whitespace-nowrap font-mono tabular-nums">
        {!row.amount ? "Ko‘rsatilmagan" : formatMoney(row.amount, row.currency)}
      </span>
    ),
    numeric: true,
  },
  {
    key: "status",
    header: "Holat",
    cell: (row) => (
      <StatusBadge tone={row.tone} icon={TONE_ICONS[row.tone]}>
        {row.status || "Ko‘rsatilmagan"}
      </StatusBadge>
    ),
  },
  {
    key: "note",
    header: "Izoh",
    cell: (row) => (
      <span className="line-clamp-2 max-w-xs" title={row.description}>
        {row.description ? row.description : "Ko‘rsatilmagan"}
      </span>
    ),
    hideOnMobile: true,
  },
];

function parseDate(value: string | null | undefined): string {
  if (!value) return "";
  // Date-only values are already local business dates; timestamps must be
  // converted to the browser's local date instead of slicing the UTC string.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function FinancePage() {
  const user = useAuthStore((s) => s.user);
  const canSendTelegram = Boolean(user?.telegram_id);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const download = async () => {
    try {
      const blob = await financeApi.downloadXlsx();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "moliya-hisoboti.xlsx";
      link.click();
      // Revoke after the browser has consumed the blob, not synchronously.
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("Excel hisobot yuklab olindi.");
    } catch {
      toast.error("Excel hisobot yuklab olinmadi.");
    }
  };

  const sendReport = useMutation({
    mutationFn: () => financeApi.sendToTelegram(),
    onSuccess: () => toast.success("Hisobot Telegramga yuborish uchun navbatga qo‘yildi."),
    onError: () => toast.error("Hisobot yuborilmadi. Telegram chat IDsini tekshiring."),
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

  const combinedRows: FinanceRow[] = [
    ...(records.data?.results ?? []).map((row) => ({
      id: `maosh-${row.id}`,
      type: "MAOSH" as const,
      // The snapshot does not always carry the period, so the real calculation
      // timestamp keeps otherwise identical salary rows distinguishable.
      date: parseDate(row.calculated_at),
      employee_name: row.employee_name,
      amount: row.net_amount,
      currency: row.currency,
      description: "Hisoblangan maosh",
      status: statusLabel(row.status),
      tone: statusTone(row.status),
    })),
    ...(adjustments.data?.results ?? []).map((row) => ({
      id: `adjustment-${row.id}`,
      type:
        row.adjustment_type === "BONUS"
          ? ("BONUS" as const)
          : row.reason_code === "ADVANCE"
            ? ("AVANS" as const)
            : ("JARIMA" as const),
      date: parseDate(row.effective_date),
      employee_name: row.employee_name,
      amount: row.amount,
      currency: row.currency,
      description: row.reason_code === "ADVANCE" ? `Maoshdan ushlanma · ${row.reason}` : row.reason,
      status: statusLabel(row.status),
      tone: statusTone(row.status),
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
      tone: statusTone(row.status),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  // One unified history; each row carries its own type badge. The individual
  // maosh/jarima/bonus/avans pages are sidebar entries of the Oylik module - no
  // duplicate category filter is shown here.
  const allRows = combinedRows;
  const pageCount = Math.max(1, Math.ceil(allRows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const rows = allRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <Page>
      <PageHeader
        title="Moliya"
        description="Maosh, avans, jarima va bonuslar bo‘yicha umumiy moliyaviy tarix."
        actions={
          <div className="flex flex-wrap items-start gap-2">
            <Button variant="secondary" onClick={() => void download()}>
              <Download size={16} aria-hidden="true" /> Excel yuklab olish
            </Button>
            <div className="flex flex-col gap-1">
              <Button
                onClick={() => sendReport.mutate()}
                disabled={!canSendTelegram}
                loading={sendReport.isPending}
                title={canSendTelegram ? undefined : "Bu profilingizda Telegram chat ID yo‘q."}
              >
                <Send size={16} aria-hidden="true" />
                {sendReport.isPending ? "Yuborilmoqda…" : "Telegramga yuborish"}
              </Button>
              {!canSendTelegram ? (
                <span className="text-caption text-ink-600">Telegram chat ID mavjud emas</span>
              ) : null}
            </div>
          </div>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Barcha hisobotlar</CardTitle>
          {!isLoading && !isError && (
            <span className="text-caption tabular-nums text-ink-600">
              {allRows.length} ta yozuv
            </span>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {isError && <ErrorState error={error} onRetry={refetch} />}
          {!isError && (
            <DataTable
              bare
              columns={columns}
              rows={rows}
              loading={isLoading}
              caption="Moliyaviy yozuvlar tarixi"
              empty={
                <EmptyState
                  bare
                  title="Hisobot topilmadi"
                  description="Maosh, avans, bonus yoki jarima yozuvi paydo bo‘lganda shu yerda ko‘rinadi. Faqat sizga biriktirilgan filiallardagi yozuvlar ko‘rsatiladi."
                  icon={<Coins size={32} strokeWidth={1.75} aria-hidden="true" />}
                />
              }
            />
          )}
          <Pagination
            page={safePage}
            hasNext={safePage < pageCount}
            onChange={setPage}
            totalPages={pageCount}
          />
          <p className="text-caption text-ink-600">
            Faqat tizimda saqlangan yozuvlar ko‘rsatiladi. Har bir turkum bo‘yicha so‘nggi 100 ta
            yozuv yuklanadi; to‘liq ro‘yxat tegishli modulda va Excel hisobotida mavjud. Maosh
            summasi hisoblash qoidalari o‘zgartirilmagan; bu sahifa faqat umumiy ko‘rinish va tarix.
          </p>
        </CardContent>
      </Card>
    </Page>
  );
}
