/**Two-step account deactivation: type the employee's name, then confirm.
 * The first step prevents accidental deletion, the second is a final gate.
 * History is kept: the backend only sets is_active=False. */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/services/api/client";
import { toast } from "@/stores/ui";

import { employeeApi } from "../api/employee.api";
import { employeeKeys } from "../hooks/employee.queries";

export function DeactivateEmployeeButton({
  employeeId,
  employeeName,
  panel,
}: {
  employeeId: string;
  employeeName: string;
  panel: string;
}) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [typed, setTyped] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const deactivate = useMutation({
    mutationFn: () => employeeApi.deactivate(employeeId),
    onSuccess: () => {
      toast.success("Akkaunt o‘chirildi (faolsizlantirildi).");
      void client.invalidateQueries({ queryKey: employeeKeys.all });
      setStep(0);
      navigate(`/${panel}/employees`, { replace: true });
    },
    onError: (error) => setLocalError(errorMessage(error)),
  });

  const nameMatches = typed.trim().toLocaleLowerCase() === employeeName.trim().toLocaleLowerCase();

  return (
    <>
      <Button
        variant="ghost"
        onClick={() => setStep(1)}
        className="text-absent hover:bg-absent-bg hover:text-absent"
      >
        <Trash2 size={18} aria-hidden="true" /> Akkauntni o‘chirish
      </Button>

      <Dialog
        open={step === 1}
        onClose={() => {
          setStep(0);
          setTyped("");
          setLocalError(null);
        }}
        title="Akkauntni o‘chirish — 1/2"
      >
        <div className="space-y-3">
          <p className="text-base text-ink-600">
            Bu amal <strong className="font-semibold text-ink">{employeeName}</strong> akkauntini
            faolsizlantiradi. Davomat, maosh va audit tarixi saqlanadi; qayta tiklash faqat
            administrator tomonidan amalga oshiriladi.
          </p>
          <Field
            label="Tasdiqlash uchun ism va familiyani yozing"
            htmlFor="deactivate-name"
            hint={`Aniq: ${employeeName}`}
          >
            <Input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
            />
          </Field>
          {localError && (
            <p role="alert" className="text-label text-absent">
              {localError}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => {
                setStep(0);
                setTyped("");
                setLocalError(null);
              }}
            >
              Bekor qilish
            </Button>
            <Button
              variant="destructive"
              disabled={!nameMatches}
              onClick={() => {
                setStep(2);
              }}
            >
              Keyingi bosqich
            </Button>
          </DialogFooter>
        </div>
      </Dialog>

      <ConfirmDialog
        open={step === 2}
        onClose={() => setStep(0)}
        onConfirm={() => deactivate.mutate()}
        title="Akkauntni o‘chirish — 2/2"
        description={`${employeeName} akkaunti faolsizlantiriladi. Bu amalni qaytarib bo‘lmaydi.`}
        confirmLabel="Ha, o‘chirish"
        destructive
      />
    </>
  );
}
