/**Self-service Telegram linking: one-time deep link from the signed-in user.*/

import { useMutation } from "@tanstack/react-query";
import { Check, Copy, ExternalLink, Link2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { authApi } from "@/services/api/auth";
import { errorMessage } from "@/services/api/client";
import { getTelegramContext } from "@/services/telegram";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/ui";
import { formatDateTime } from "@/utils/format";

export function TelegramLinkCard() {
  const user = useAuthStore((s) => s.user);
  const inTelegram = getTelegramContext().isTelegram;
  const [link, setLink] = useState<{ url: string; expires_at: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const connected = Boolean(user?.telegram_id);

  const issue = useMutation({
    mutationFn: () => authApi.telegramLinkToken(),
    onSuccess: (data) => {
      setLink({ url: data.link_url, expires_at: data.expires_at });
      setCopied(false);
      setLocalError(null);
    },
    onError: (error) => setLocalError(errorMessage(error)),
  });

  const copy = async () => {
    if (!link?.url) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
    } catch {
      toast.error("Nusxalash amalga oshmadi.");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Link2 size={18} className="text-ink-600" aria-hidden="true" /> Telegram bot bilan
          bog‘lash
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {connected ? (
          <p className="flex items-center gap-2 rounded-input bg-present-bg p-3 text-label text-present">
            <Check size={18} aria-hidden="true" /> Telegram hisobi ulangan. Bildirishnomalar botga
            ham yuboriladi.
          </p>
        ) : (
          <>
            <p className="text-label text-ink-600">
              Havolani ochib botga kirish orqali hisobingizni Telegram‘ga bog‘lang. Bu bir martalik
              havola — 72 soat amal qiladi.
            </p>
            {inTelegram && (
              <p className="rounded-input bg-mist p-3 text-caption text-ink-600">
                Agar Telegram hisobi hali bog‘lanmagan bo‘lsa, quyidagi havolani oching. Havola bir
                martalik va 72 soat amal qiladi.
              </p>
            )}
            <Button
              variant="secondary"
              onClick={() => issue.mutate()}
              loading={issue.isPending}
              type="button"
            >
              Bog‘lash havolasini olish
            </Button>
            {localError && (
              <p role="alert" className="text-label text-absent">
                {localError}
              </p>
            )}
            {link && (
              <div className="space-y-2 rounded-input border border-fog bg-ice p-3">
                <p className="break-all text-label text-ink">
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-brand-700 underline"
                  >
                    {link.url} <ExternalLink size={14} aria-hidden="true" />
                  </a>
                </p>
                <p className="text-caption text-ink-600">
                  Amal qilish muddati: {formatDateTime(link.expires_at)}
                </p>
                <Button variant="ghost" size="sm" type="button" onClick={() => void copy()}>
                  {copied ? (
                    <Check size={16} aria-hidden="true" />
                  ) : (
                    <Copy size={16} aria-hidden="true" />
                  )}{" "}
                  {copied ? "Nusxalandi" : "Nusxalash"}
                </Button>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
