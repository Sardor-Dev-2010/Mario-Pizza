/**Notifications: list, unread count, read actions and preferences.*/

import { BellOff, CheckCheck, Settings2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { PageHeader } from "@/components/data-display";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { asRows } from "@/hooks";
import { panelPath } from "@/app/navigation";
import { useAuthStore } from "@/stores/auth";
import { errorMessage } from "@/services/api/client";
import { notificationsApi } from "@/services/api/notifications";
import { toast } from "@/stores/ui";
import type { NotificationChannel } from "@/types/api";
import { formatDateTime, EMPTY_TEXT } from "@/utils/format";
import { cn } from "@/utils/cn";

const channels: NotificationChannel[] = ["IN_APP", "PUSH", "EMAIL", "SMS"];
const CHANNEL_LABELS: Record<NotificationChannel, string> = {
  IN_APP: "Ilova ichida",
  PUSH: "Telegram / Push",
  EMAIL: "Email",
  SMS: "SMS",
};

export function NotificationsPage() {
  const client = useQueryClient();
  const role = useAuthStore((state) => state.user?.role) ?? "EMPLOYEE";
  const list = useQuery({
    queryKey: ["notifications", "list"],
    queryFn: () => notificationsApi.list({ page_size: 50 }),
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
  const unread = unreadCount.data?.unread ?? 0;

  return (
    <section className="space-y-5">
      <PageHeader
        title="Bildirishnomalar"
        description={`${unread} ta o‘qilmagan xabar`}
        actions={
          <Button
            variant="secondary"
            onClick={() => void markAll.mutateAsync()}
            disabled={!unread || markAll.isPending}
          >
            <CheckCheck size={18} /> Barchasini o‘qilgan qilish
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Xabarlar</CardTitle>
          </CardHeader>
          <CardContent>
            {list.isLoading && <LoadingState />}
            {list.isError && <ErrorState error={list.error} onRetry={() => void list.refetch()} />}
            {!list.isLoading && !list.isError && !rows.length && (
              <EmptyState
                title="Xabar yo‘q"
                description="Yangi bildirishnomalar shu yerda paydo bo‘ladi."
                icon={<BellOff size={32} strokeWidth={1.75} />}
              />
            )}
            <ul className="divide-y divide-line">
              {rows.map((row) => (
                <li
                  key={row.id}
                  className={cn(
                    "flex items-start justify-between gap-3 py-3 first:pt-0",
                    !row.read_at && "bg-ice/60",
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-ink">{row.title}</p>
                      {!row.read_at && <StatusBadge tone="brand">Yangi</StatusBadge>}
                    </div>
                    <p className="mt-1 text-base text-ink-600">{row.body || EMPTY_TEXT}</p>
                    <p className="mt-1 font-mono text-caption text-ink-600">
                      {formatDateTime(row.created_at)} · {row.type_label}
                    </p>
                  </div>
                  {!row.read_at && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="O‘qilgan deb belgilash"
                      onClick={() => void markRead.mutateAsync(row.id)}
                    >
                      <CheckCheck size={18} />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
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
                return (
                  <li
                    key={channel}
                    className="flex items-center justify-between gap-3 rounded-input border border-fog p-3"
                  >
                    <span className="text-label text-ink">{CHANNEL_LABELS[channel]}</span>
                    <label className="flex min-h-11 items-center gap-2">
                      <input
                        type="checkbox"
                        checked={pref ? pref.is_enabled : true}
                        onChange={(event) =>
                          void updatePref.mutateAsync({ channel, enabled: event.target.checked })
                        }
                        className="h-6 w-6 accent-indigo"
                        aria-label={`${channel} bildirishnomalari`}
                      />
                      <span className="text-label text-ink-600">
                        {(pref?.is_enabled ?? true) ? "Yoqilgan" : "O‘chirilgan"}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
