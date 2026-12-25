/**Notification API service.*/

import type {
  ApiListParams,
  AppNotification,
  NotificationChannel,
  NotificationPreference,
  Paginated,
} from "@/types/api";

import { api } from "./client";
import { endpoints } from "./endpoints";

export const notificationsApi = {
  list: (params?: ApiListParams) =>
    api.get<Paginated<AppNotification> | AppNotification[]>(endpoints.notifications.list, {
      params,
    }),
  unreadCount: () => api.get<{ unread: number }>(endpoints.notifications.unreadCount),
  markRead: (id: string) => api.post<AppNotification>(endpoints.notifications.read(id)),
  markAllRead: () => api.post<{ unread: number }>(endpoints.notifications.readAll),
  sendFile: (filename: string, contentBase64: string) =>
    api.post<{ sent: boolean; message_id: number }>(endpoints.notifications.sendFile, {
      filename,
      content_base64: contentBase64,
    }),
  preferences: () => api.get<NotificationPreference[]>(endpoints.notifications.preferences),
  updatePreference: (channel: NotificationChannel, isEnabled: boolean) =>
    api.put<NotificationPreference>(endpoints.notifications.preference(channel), {
      is_enabled: isEnabled,
    }),
};
