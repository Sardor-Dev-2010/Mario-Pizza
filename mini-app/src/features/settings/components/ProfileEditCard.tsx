/**Self-service profile edit: the signed-in user changes their own name and email.
 * Role, branch scope and login credentials stay server-controlled. */

import { useMutation } from "@tanstack/react-query";
import { UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authApi } from "@/services/api/auth";
import { errorMessage } from "@/services/api/client";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/ui";

export function ProfileEditCard() {
  const user = useAuthStore((s) => s.user);
  const branchIds = useAuthStore((s) => s.branchIds);
  const setUser = useAuthStore((s) => s.setUser);
  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [localError, setLocalError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () => authApi.updateMe({ full_name: fullName.trim(), email: email.trim() || null }),
    onSuccess: (data) => {
      setUser(data.user, data.branch_ids);
      toast.success("Profil ma’lumotlari saqlandi");
      setLocalError(null);
    },
    onError: (error) => setLocalError(errorMessage(error)),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!fullName.trim()) {
      setLocalError("Ism va familiya bo‘sh bo‘lishi mumkin emas.");
      document.getElementById("profile-fullname")?.focus();
      return;
    }
    setLocalError(null);
    save.mutate();
  };

  const unchanged =
    fullName.trim() === (user?.full_name ?? "") && email.trim() === (user?.email ?? "");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserRound size={18} className="text-ink-600" aria-hidden="true" /> Profilni tahrirlash
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="max-w-md space-y-3">
          <Field label="Ism va familiya" htmlFor="profile-fullname">
            <Input
              id="profile-fullname"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              autoComplete="name"
              required
            />
          </Field>
          <Field
            label="Email"
            htmlFor="profile-email"
            hint="Ixtiyoriy. Bildirishnomalar uchun ishlatilishi mumkin."
          >
            <Input
              id="profile-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
            />
          </Field>
          {localError && (
            <p role="alert" className="text-label text-absent">
              {localError}
            </p>
          )}
          <Button type="submit" loading={save.isPending} disabled={unchanged}>
            Profilni saqlash
          </Button>
          <p className="text-caption text-ink-600">
            Telefon raqami, rol va filiallar server tomonidan boshqariladi.
            {branchIds.length ? ` Siz ${branchIds.length} ta filialga biriktirilgansiz.` : ""}
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
