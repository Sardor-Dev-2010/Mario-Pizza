/**Notification channel preferences backed by the existing notifications API.*/

import { Bell, Mail, MessageSquare, Send, type LucideIcon } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { Switch } from "@/components/ui/switch";
import { errorMessage } from "@/services/api/client";
import { notificationsApi } from "@/services/api/notifications";
import { toast } from "@/stores/ui";
import type { NotificationChannel } from "@/types/api";

const channels: { value: NotificationChannel; label: string; hint: string; icon: LucideIcon }[] = [
  {
    value: "IN_APP",
    label: "Ilova ichida",
    hint: "Qo‘ng‘iroq belgisi va xabarlar ro‘yxati",
    icon: Bell,
  },
  {
    value: "PUSH",
    label: "Telegram / Push",
    hint: "Telegram bot orqali darhol xabar",
    icon: Send,
  },
  { value: "EMAIL", label: "Email", hint: "Elektron pochtaga yuboriladi", icon: Mail },
  { value: "SMS", label: "SMS", hint: "Telefon raqamiga qisqa xabar", icon: MessageSquare },
];

export function NotificationPreferencesCard() {
  const client = useQueryClient();
  const preferences = useQuery({
    queryKey: ["notifications", "preferences"],
    queryFn: notificationsApi.preferences,
  });
  const update = useMutation({
    mutationFn: ({ channel, enabled }: { channel: NotificationChannel; enabled: boolean }) =>
      notificationsApi.updatePreference(channel, enabled),
    onMutate: async ({ channel, enabled }) => {
      await client.cancelQueries({ queryKey: ["notifications", "preferences"] });
      const previous = client.getQueryData(["notifications", "preferences"]);
      client.setQueryData(["notifications", "preferences"], (old: unknown) => {
        if (!Array.isArray(old)) return old;
        const exists = old.some((item) => item.channel === channel);
        if (exists) {
          return old.map((item) =>
            item.channel === channel ? { ...item, is_enabled: enabled } : item,
          );
        }
        return [
          ...old,
          { id: `optimistic-${channel}`, channel, is_enabled: enabled, created_at: "" },
        ];
      });
      return { previous };
    },
    onError: (error, _variables, context) => {
      if (context?.previous)
        client.setQueryData(["notifications", "preferences"], context.previous);
      toast.error(errorMessage(error));
    },
    onSuccess: () => toast.success("Bildirishnoma sozlamasi saqlandi"),
    onSettled: () => void client.invalidateQueries({ queryKey: ["notifications", "preferences"] }),
  });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Bildirishnoma sozlamalari</CardTitle>
          <p className="mt-1 text-caption text-ink-600">
            Qaysi kanal orqali xabar olishni o‘zingiz tanlaysiz.
          </p>
        </div>
        {update.isPending && (
          <span role="status" className="text-caption text-ink-600">
            Saqlanmoqda…
          </span>
        )}
      </CardHeader>
      <CardContent>
        {preferences.isLoading && <LoadingState label="Sozlamalar yuklanmoqda…" />}
        {preferences.isError && (
          <ErrorState error={preferences.error} onRetry={() => void preferences.refetch()} />
        )}
        {preferences.data && (
          <ul className="divide-y divide-fog rounded-input border border-fog">
            {channels.map((channel) => {
              const pref = preferences.data.find((item) => item.channel === channel.value);
              const enabled = pref ? pref.is_enabled : true;
              return (
                <li
                  key={channel.value}
                  className="flex min-h-14 items-center justify-between gap-3 px-3 py-2 sm:px-4"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-input bg-brand-50 text-brand-600">
                      <channel.icon size={16} aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-label text-ink">{channel.label}</span>
                      <span className="block truncate text-caption text-ink-600">
                        {channel.hint}
                      </span>
                    </span>
                  </span>
                  <Switch
                    id={`pref-${channel.value}`}
                    checked={enabled}
                    ariaLabel={`${channel.label} bildirishnomalari`}
                    label={enabled ? "Yoqilgan" : "O‘chirilgan"}
                    disabled={update.isPending && update.variables?.channel === channel.value}
                    onChange={(checked) =>
                      update.mutate({ channel: channel.value, enabled: checked })
                    }
                    className="shrink-0"
                  />
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
