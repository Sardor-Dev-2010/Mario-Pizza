/**Manager employee onboarding: create EMPLOYEE + issue one-time Telegram invitation.*/

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { toast } from "@/stores/ui";

import { useCreateEmployee, useInviteEmployee } from "../hooks/employee.queries";

type BranchOption = { id: string; name: string };

export function EmployeeOnboardingDialog({
  open,
  onClose,
  branches,
}: {
  open: boolean;
  onClose: () => void;
  branches: BranchOption[];
}) {
  const create = useCreateEmployee();
  const invite = useInviteEmployee();
  const [form, setForm] = useState({
    full_name: "",
    username: "",
    phone: "",
    position: "Xodim",
    branch_id: branches[0]?.id ?? "",
    hire_date: new Date().toISOString().slice(0, 10),
    notes: "",
  });
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const set = (key: keyof typeof form, value: string) =>
    setForm((previous) => ({ ...previous, [key]: value }));
  const busy = create.isPending || invite.isPending;

  const submit = async () => {
    if (!form.full_name.trim() || !form.username.trim() || !form.branch_id) {
      toast.error("Ism, foydalanuvchi nomi va filial majburiy.");
      return;
    }
    try {
      const employee = await create.mutateAsync({
        full_name: form.full_name.trim(),
        username: form.username.trim(),
        phone: form.phone.trim(),
        position: form.position.trim(),
        branch_id: form.branch_id,
        hire_date: form.hire_date,
        notes: form.notes.trim(),
      });
      const result = await invite.mutateAsync({
        id: employee.employee_id,
        branchId: form.branch_id,
      });
      setInviteUrl(result.invitation_url);
      toast.success("Xodim yaratildi, taklif tayyor.");
    } catch {
      // mutation hooks surface the error via toast
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Xodim qo‘shish">
      <div className="space-y-3">
        <div>
          <Label htmlFor="emp-fullname">Ism va familiya</Label>
          <Input
            id="emp-fullname"
            value={form.full_name}
            onChange={(e) => set("full_name", e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="emp-username">Foydalanuvchi nomi</Label>
          <Input
            id="emp-username"
            value={form.username}
            onChange={(e) => set("username", e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="emp-phone">Telefon</Label>
          <Input id="emp-phone" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
        </div>
        <div>
          <Label htmlFor="emp-position">Lavozim</Label>
          <Input
            id="emp-position"
            value={form.position}
            onChange={(e) => set("position", e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="emp-branch">Taklif filiali</Label>
          <Select
            id="emp-branch"
            value={form.branch_id}
            onChange={(e) => set("branch_id", e.target.value)}
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="emp-hire">Ishga kirgan sana</Label>
          <Input
            id="emp-hire"
            type="date"
            value={form.hire_date}
            onChange={(e) => set("hire_date", e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="emp-notes">Izoh</Label>
          <Input id="emp-notes" value={form.notes} onChange={(e) => set("notes", e.target.value)} />
        </div>
        {inviteUrl && (
          <p className="rounded-input bg-powder p-3 text-label text-ink" role="status">
            Taklif havolasi: {inviteUrl} — xodimga yuboring.
          </p>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} type="button">
            Yopish
          </Button>
          <Button onClick={() => void submit()} disabled={busy} type="button">
            {busy ? "Saqlanmoqda…" : "Yaratish va taklif qilish"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
