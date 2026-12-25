/**Self-service password change for the signed-in user.*/

import { useMutation } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authApi } from "@/services/api/auth";
import { errorMessage } from "@/services/api/client";
import { toast } from "@/stores/ui";

export function ChangePasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const change = useMutation({
    mutationFn: () => authApi.changePassword(current, next, confirm),
    onSuccess: () => {
      toast.success("Parol o‘zgartirildi");
      setCurrent("");
      setNext("");
      setConfirm("");
      setLocalError(null);
    },
    onError: (error) => setLocalError(errorMessage(error)),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (next !== confirm) {
      setLocalError("Parollar mos kelmadi.");
      return;
    }
    if (next.length < 10) {
      setLocalError("Parol kamida 10 belgidan iborat bo‘lishi kerak.");
      return;
    }
    setLocalError(null);
    change.mutate();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound size={18} className="text-ink-600" aria-hidden="true" /> Parolni o‘zgartirish
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="max-w-md space-y-3">
          <Field label="Joriy parol" htmlFor="pwd-current">
            <Input
              id="pwd-current"
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
              required
            />
          </Field>
          <Field label="Yangi parol" htmlFor="pwd-new" hint="Kamida 10 belgi.">
            <Input
              id="pwd-new"
              type="password"
              autoComplete="new-password"
              value={next}
              onChange={(event) => setNext(event.target.value)}
              required
            />
          </Field>
          <Field label="Yangi parolni tasdiqlang" htmlFor="pwd-confirm">
            <Input
              id="pwd-confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              required
            />
          </Field>
          {localError && (
            <p role="alert" className="text-label text-absent">
              {localError}
            </p>
          )}
          <Button type="submit" loading={change.isPending} disabled={!current || !next || !confirm}>
            Parolni saqlash
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
