/**Manager one-time reissue of a temporary password; raw value never persists.*/

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/stores/ui";

import { useResetEmployeePassword } from "../hooks/employee.queries";

export function EmployeePasswordResetDialog({
  employeeId,
  employeeName,
  open,
  onClose,
}: {
  employeeId: string;
  employeeName: string;
  open: boolean;
  onClose: () => void;
}) {
  const reset = useResetEmployeePassword();
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleClose = () => {
    setTemporaryPassword(null);
    setCopied(false);
    reset.reset();
    onClose();
  };

  const issue = async () => {
    try {
      const result = await reset.mutateAsync(employeeId);
      const raw = result.temporary_password;
      reset.reset(); // clear React Query mutation result
      setTemporaryPassword(raw);
      setCopied(false);
    } catch {
      // hook surfaces error toast
    }
  };

  const copy = async () => {
    if (!temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setCopied(true);
    } catch {
      toast.error("Nusxalash amalga oshmadi. Qo‘lda nusxalab oling.");
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} title="Yangi vaqtinchalik parol">
      {!temporaryPassword ? (
        <div className="space-y-3">
          <p className="text-base text-ink-600">
            {employeeName} uchun yangi vaqtinchalik parol yaratiladi. Eski vaqtinchalik parol darhol
            yaroqsiz bo‘ladi.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={handleClose}>
              Bekor qilish
            </Button>
            <Button type="button" onClick={() => void issue()} disabled={reset.isPending}>
              {reset.isPending ? "Yaratilmoqda…" : "Yangi parol yaratish"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-input border border-fog bg-powder p-3" role="status">
            <p className="break-all font-mono text-base text-ink">{temporaryPassword}</p>
          </div>
          <p className="text-label text-brand-600" role="alert">
            Bu parol faqat bir marta ko‘rsatiladi. Uni xodimga yetkazing. Birinchi kirishda doimiy
            parol o‘rnatiladi.
          </p>
          <p className="text-caption text-ink-600">
            Muddati 72 soat. Dialog yopilgach ko‘rib bo‘lmaydi.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => void copy()}>
              {copied ? (
                <Check size={18} aria-hidden="true" />
              ) : (
                <Copy size={18} aria-hidden="true" />
              )}{" "}
              {copied ? "Nusxalandi" : "Nusxalash"}
            </Button>
            <Button type="button" onClick={handleClose}>
              Yopish
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
