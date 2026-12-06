/**Notification channel preferences backed by the existing notifications API.*/

import { Bell, LoaderCircle } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/input";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { errorMessage } from "@/services/api/client";
import { notificationsApi } from "@/services/api/notifications";
import { toast } from "@/stores/ui";
import type { NotificationChannel } from "@/types/api";

const channels: { value: NotificationChannel; label: string }[] = [
  { value: "IN_APP", label: "Ilova ichida" },
  { value: "PUSH", label: "Telegram / Push" },
  { value: "EMAIL", label: "Email" },
  { value: "SMS", label: "SMS" },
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
        <CardTitle>Bildirishnoma sozlamalari</CardTitle>
        {update.isPending && (
          <LoaderCircle size={18} className="animate-spin text-ink-600" aria-label="Saqlanmoqda" />
        )}
      </CardHeader>
      <CardContent>
        {preferences.isLoading && <LoadingState label="Sozlamalar yuklanmoqda…" />}
        {preferences.isError && (
          <ErrorState error={preferences.error} onRetry={() => void preferences.refetch()} />
        )}
        {preferences.data && (
          <ul className="space-y-2">
            {channels.map((channel) => {
              const pref = preferences.data.find((item) => item.channel === channel.value);
              const enabled = pref ? pref.is_enabled : true;
              return (
                <li
                  key={channel.value}
                  className="flex items-center justify-between gap-3 rounded-input border border-fog p-3"
                >
                  <label
                    htmlFor={`pref-${channel.value}`}
                    className="flex items-center gap-2 text-label text-ink"
                  >
                    <Bell size={16} className="text-ink-600" />
                    {channel.label}
                  </label>
                  <label className="flex min-h-11 items-center gap-2">
                    <Checkbox
                      id={`pref-${channel.value}`}
                      checked={enabled}
                      onChange={(event) =>
                        void update.mutateAsync({
                          channel: channel.value,
                          enabled: event.target.checked,
                        })
                      }
                      aria-label={`${channel.label} bildirishnomalari`}
                    />
                    <span className="text-label text-ink-600">
                      {enabled ? "Yoqilgan" : "O‘chirilgan"}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
