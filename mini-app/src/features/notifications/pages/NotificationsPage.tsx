/**Notifications: list, unread count, read actions and preferences.*/

import {
  Bell,
  BellOff,
  CheckCheck,
  CheckCircle2,
  LoaderCircle,
  MinusCircle,
  Settings2,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Dialog } from "@/components/ui/dialog";
import { Pagination } from "@/components/ui/pagination";
import { Switch } from "@/components/ui/switch";
import { Tooltip } from "@/components/ui/tooltip";
import { asRows } from "@/hooks";
import { panelPath } from "@/app/navigation";
import { useAuthStore } from "@/stores/auth";
import { errorMessage } from "@/services/api/client";
import { notificationsApi } from "@/services/api/notifications";
import { toast } from "@/stores/ui";
import type { AppNotification, NotificationChannel } from "@/types/api";
import { formatDateTime } from "@/utils/format";
import { statusLabel } from "@/utils/labels";
import { notificationBodyUz } from "../notificationText";
import { cn } from "@/utils/cn";

const channels: NotificationChannel[] = ["IN_APP", "PUSH", "EMAIL", "SMS"];
const CHANNEL_LABELS: Record<NotificationChannel, string> = {
  IN_APP: "Ilova ichida",
  PUSH: "Telegram / Push",
  EMAIL: "Email",
  SMS: "SMS",
};

type Availability = "loading" | "error" | "on" | "off";

/**One channel state shown as icon + word, never color alone.*/
function ChannelState({ availability }: { availability: Availability }) {
  const icon =
    availability === "loading" ? (
      <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
    ) : availability === "error" ? (
      <XCircle size={16} aria-hidden="true" />
    ) : availability === "on" ? (
      <CheckCircle2 size={16} aria-hidden="true" />
    ) : (
      <MinusCircle size={16} aria-hidden="true" />
    );
  const label =
    availability === "loading"
      ? "Yuklanmoqda…"
      : availability === "error"
        ? "Aniqlanmadi"
        : availability === "on"
          ? "Yoqilgan"
          : "O‘chirilgan";
  return (
    <span className="flex min-w-0 items-center gap-2 text-label text-ink-600">
      {icon}
      <span className="truncate">{label}</span>
    </span>
  );
}

export function NotificationsPage() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const role = useAuthStore((state) => state.user?.role) ?? "EMPLOYEE";
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AppNotification | null>(null);
  const list = useQuery({
    queryKey: ["notifications", "list", page],
    queryFn: () => notificationsApi.list({ page, page_size: 50 }),
  });
  const unreadCount = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: notificationsApi.unreadCount,
  });
  const prefs = useQuery({
    queryKey: ["notifications", "preferences"],
    queryFn: notificationsApi.preferences,
  });
  const markRead = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => void client.invalidateQueries({ queryKey: ["notifications"] }),
    onError: (error) => toast.error(errorMessage(error)),
  });
  const markAll = useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => {
      toast.success("Barchasi o‘qilgan deb belgilandi");
      void client.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const updatePref = useMutation({
    mutationFn: ({ channel, enabled }: { channel: NotificationChannel; enabled: boolean }) =>
      notificationsApi.updatePreference(channel, enabled),
    onSuccess: () => {
      toast.success("Sozlamalar saqlandi");
      void client.invalidateQueries({ queryKey: ["notifications", "preferences"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const rows = asRows(list.data);
  // The dialog follows the list: marking a row read updates its badge at once.
  const selectedRow = selected ? (rows.find((row) => row.id === selected.id) ?? selected) : null;
  // Only manager and owner panels have an approval queue.
  const canOpenApprovals = role === "OWNER" || role === "MANAGER";
  const hasNext = !Array.isArray(list.data) && Boolean(list.data?.next);
  const unread = unreadCount.data?.unread ?? 0;

  /**One press both opens the detail and clears the unread dot.*/
  function openNotification(row: AppNotification) {
    setSelected(row);
    if (!row.read_at) markRead.mutate(row.id);
  }

  return (
    <Page>
      <PageHeader
        title="Bildirishnomalar"
        description={`${unread} ta o‘qilmagan xabar`}
        actions={
          <Button
            variant="secondary"
            onClick={() => markAll.mutate()}
            disabled={!unread}
            loading={markAll.isPending}
          >
            <CheckCheck size={18} aria-hidden="true" /> Barchasini o‘qilgan qilish
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Xabarlar</CardTitle>
            <span className="text-caption tabular-nums text-ink-600">{rows.length} ta xabar</span>
          </CardHeader>
          <CardContent className="space-y-4">
            {list.isLoading && <LoadingState />}
            {list.isError && <ErrorState error={list.error} onRetry={() => void list.refetch()} />}
            {!list.isLoading && !list.isError && !rows.length && (
              <EmptyState
                title="Xabar yo‘q"
                description="Yangi bildirishnomalar shu yerda paydo bo‘ladi."
                icon={<BellOff size={32} strokeWidth={1.75} aria-hidden="true" />}
              />
            )}
            <ul className="divide-y divide-fog">
              {rows.map((row) => (
                <li
                  key={row.id}
                  className={cn(
                    "flex items-start justify-between gap-3 py-4 first:pt-0",
                    !row.read_at && "bg-ice/60",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => openNotification(row)}
                    className="flex min-w-0 flex-1 gap-3 text-left"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-2 h-2 w-2 shrink-0 rounded-pill",
                        row.read_at ? "bg-fog" : "bg-indigo",
                      )}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={cn(
                            "truncate text-ink",
                            row.read_at ? "font-medium" : "font-semibold",
                          )}
                        >
                          {row.title}
                        </p>
                        {!row.read_at && (
                          <StatusBadge tone="brand" icon={<Bell size={14} aria-hidden="true" />}>
                            Yangi
                          </StatusBadge>
                        )}
                      </div>
                      <p className="mt-1 break-words text-base text-ink-600">
                        {notificationBodyUz(row.body)}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 font-mono text-caption tabular-nums text-ink-600">
                        <span>{formatDateTime(row.created_at)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-sans">{statusLabel(row.type)}</span>
                      </p>
                    </div>
                  </button>
                  {!row.read_at && (
                    <Tooltip content="O‘qilgan deb belgilash" side="top">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="O‘qilgan deb belgilash"
                        onClick={() => markRead.mutate(row.id)}
                      >
                        <CheckCheck size={18} aria-hidden="true" />
                      </Button>
                    </Tooltip>
                  )}
                </li>
              ))}
            </ul>
            <Pagination page={page} hasNext={hasNext} onChange={setPage} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="items-start">
            <CardTitle>Kanallar</CardTitle>
            <Link
              to={panelPath(role, "/settings")}
              className="inline-flex min-h-11 items-center gap-2 rounded-btn px-2 text-label font-semibold text-indigo hover:bg-mist"
            >
              <Settings2 size={18} aria-hidden="true" /> Sozlamalarda boshqarish
            </Link>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {channels.map((channel) => {
                const pref = prefs.data?.find((item) => item.channel === channel);
                const availability: Availability = prefs.isLoading
                  ? "loading"
                  : prefs.isError
                    ? "error"
                    : pref
                      ? pref.is_enabled
                        ? "on"
                        : "off"
                      : "on";
                const enabled = availability === "on";
                return (
                  <li
                    key={channel}
                    className="flex items-center justify-between gap-3 rounded-input border border-fog p-3"
                  >
                    <ChannelState availability={availability} />
                    <Switch
                      id={`notification-channel-${channel}`}
                      checked={enabled}
                      disabled={availability === "loading" || availability === "error"}
                      onChange={(next) => updatePref.mutate({ channel, enabled: next })}
                      label={CHANNEL_LABELS[channel]}
                    />
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selectedRow?.title ?? "Bildirishnoma"}
      >
        {selectedRow && (
          <div className="space-y-4">
            <p className="whitespace-pre-line break-words text-base text-ink-600">
              {notificationBodyUz(selectedRow.body)}
            </p>
            <dl className="divide-y divide-fog rounded-input bg-mist px-4 text-label">
              <div className="flex justify-between gap-3 py-2">
                <dt className="text-ink-600">Turi</dt>
                <dd>{statusLabel(selectedRow.type)}</dd>
              </div>
              <div className="flex justify-between gap-3 py-2">
                <dt className="text-ink-600">Vaqti</dt>
                <dd className="tabular-nums">{formatDateTime(selectedRow.created_at)}</dd>
              </div>
              <div className="flex justify-between gap-3 py-2">
                <dt className="text-ink-600">Filial</dt>
                <dd className="truncate">{selectedRow.branch_name}</dd>
              </div>
              <div className="flex justify-between gap-3 py-2">
                <dt className="text-ink-600">Holat</dt>
                <dd>{selectedRow.read_at ? "O‘qilgan" : "Yangi"}</dd>
              </div>
            </dl>
            <div className="flex flex-wrap justify-end gap-2">
              {canOpenApprovals &&
                (selectedRow.type === "MANUAL_REVIEW" || selectedRow.type === "VERIFICATION") && (
                  <Button
                    onClick={() => {
                      setSelected(null);
                      navigate(panelPath(role, "/approvals"));
                    }}
                  >
                    Tasdiqlash navbatini ochish
                  </Button>
                )}
              <Button variant="secondary" onClick={() => setSelected(null)}>
                Yopish
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </Page>
  );
}
