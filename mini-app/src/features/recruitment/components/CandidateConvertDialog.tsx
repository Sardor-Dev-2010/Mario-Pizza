/**HIRED candidate -> employee conversion. The temporary password is shown once.*/

import { Check, Copy, KeyRound, UserPlus } from "lucide-react";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/services/api/client";
import { toast } from "@/stores/ui";

export interface ConvertibleCandidate {
  id: string;
  full_name: string;
  phone: string;
  position: string;
}

interface ConvertResult {
  employee_id: string;
  full_name: string;
  temporary_password: string;
  detail: string;
}

/** Parent should pass `key={candidate?.id}` so the one-time password never leaks across candidates. */
export function CandidateConvertDialog({
  candidate,
  onClose,
  onConverted,
}: {
  candidate: ConvertibleCandidate | null;
  onClose: () => void;
  onConverted?: () => void;
}) {
  const [username, setUsername] = useState(() =>
    (candidate?.phone ?? "").replace(/\D/g, "").slice(-12),
  );
  const [result, setResult] = useState<ConvertResult | null>(null);
  const [copied, setCopied] = useState(false);
  const convert = useMutation({
    mutationFn: () =>
      api.post<ConvertResult>(
        `/recruitment/candidates/${candidate!.id}/convert/`,
        username.trim() ? { username: username.trim() } : {},
      ),
    onSuccess: (data) => {
      setResult(data);
      onConverted?.();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const close = () => {
    convert.reset(); // never leave the raw password in the mutation cache
    setResult(null);
    onClose();
  };

  const copyPassword = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.temporary_password);
      setCopied(true);
    } catch {
      toast.error("Nusxalash amalga oshmadi. Qo‘lda nusxalab oling.");
    }
  };

  return (
    <Dialog open={Boolean(candidate)} onClose={close} title="Nomzodni xodimga o‘tkazish">
      {result ? (
        <div className="space-y-4">
          <p className="flex items-start gap-2 text-base text-ink">
            <Check size={18} className="mt-0.5 shrink-0 text-present" aria-hidden="true" />
            {result.full_name} uchun xodim akkaunti yaratildi. Vaqtinchalik parol faqat bir marta
            ko‘rsatiladi.
          </p>
          <div className="rounded-input border border-fog bg-mist p-3">
            <p className="flex items-center gap-2 text-label text-ink-600">
              <KeyRound size={16} aria-hidden="true" /> Vaqtinchalik parol
            </p>
            <p className="mt-2 break-all font-mono text-base text-ink">
              {result.temporary_password}
            </p>
          </div>
          <DialogFooter className="mt-0">
            <Button variant="secondary" onClick={copyPassword}>
              {copied ? (
                <Check size={16} aria-hidden="true" />
              ) : (
                <Copy size={16} aria-hidden="true" />
              )}
              {copied ? "Nusxalandi" : "Nusxalash"}
            </Button>
            <Button onClick={close}>Yopish</Button>
          </DialogFooter>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-base text-ink-600">
            {candidate?.full_name} uchun EMPLOYEE akkaunti yaratiladi va vaqtinchalik parol
            beriladi. Parol faqat bir marta ko‘rsatiladi.
          </p>
          <Field
            label="Foydalanuvchi nomi"
            htmlFor="convert-username"
            hint="Telefon raqamidan hosil qilindi; band bo‘lsa o‘zgartiring."
          >
            <Input
              id="convert-username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="off"
            />
          </Field>
          <DialogFooter className="mt-0">
            <Button variant="secondary" onClick={close}>
              Bekor qilish
            </Button>
            <Button
              loading={convert.isPending}
              disabled={!username.trim()}
              onClick={() => convert.mutate()}
            >
              <UserPlus size={16} aria-hidden="true" /> O‘tkazish
            </Button>
          </DialogFooter>
        </div>
      )}
    </Dialog>
  );
}
