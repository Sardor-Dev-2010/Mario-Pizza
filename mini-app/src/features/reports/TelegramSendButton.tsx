/**Deliver a generated report through the Telegram bot chat.
 *
 * Telegram WebViews frequently block blob downloads, so the chat the user
 * already reads is the dependable destination. Hidden unless the account is
 * linked to Telegram; the server never accepts another chat id.
 */

import { Send } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { errorMessage } from "@/services/api/client";
import { notificationsApi } from "@/services/api/notifications";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/ui";
import { blobToBase64 } from "@/utils/download";

export interface TelegramFile {
  blob: Blob;
  filename: string;
}

export function TelegramSendButton({
  build,
  label = "Botga yuborish",
}: {
  /**Builds the same workbook as the download action; null when there is no data.*/
  build: () => TelegramFile | null | Promise<TelegramFile | null>;
  label?: string;
}) {
  const telegramId = useAuthStore((state) => state.user?.telegram_id);
  const [sending, setSending] = useState(false);

  if (!telegramId) return null;

  async function send() {
    setSending(true);
    try {
      const file = await build();
      if (!file) {
        toast.error("Yuborish uchun ma’lumot yo‘q.");
        return;
      }
      await notificationsApi.sendFile(file.filename, await blobToBase64(file.blob));
      toast.success("Hisobot Telegram botga yuborildi.");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSending(false);
    }
  }

  return (
    <Button variant="secondary" loading={sending} onClick={() => void send()}>
      <Send size={18} aria-hidden="true" /> {label}
    </Button>
  );
}
