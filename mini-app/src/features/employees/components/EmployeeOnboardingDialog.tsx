/**Manager employee onboarding: create EMPLOYEE + one-time password; issue optional invite.*/

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { toast } from "@/stores/ui";

import { useCreateEmployee, useInviteEmployee } from "../hooks/employee.queries";

type BranchOption = { id: string; name: string };

const WEEKDAYS = [
  { value: 1, label: "Dush" },
  { value: 2, label: "Sesh" },
  { value: 3, label: "Chor" },
  { value: 4, label: "Pay" },
  { value: 5, label: "Jum" },
  { value: 6, label: "Shan" },
  { value: 7, label: "Yak" },
];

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
    phone: "",
    additional_phone: "",
    birth_date: "",
    position: "Xodim",
    branch_id: branches[0]?.id ?? "",
    hire_date: new Date().toISOString().slice(0, 10),
    notes: "",
    work_start: "09:00",
    work_end: "18:00",
    salary: "",
    bonus: "",
  });
  const [workDays, setWorkDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const set = (key: keyof typeof form, value: string) =>
    setForm((previous) => ({ ...previous, [key]: value }));
  const busy = create.isPending || invite.isPending;

  const resetLocal = () => {
    setTemporaryPassword(null);
    setInviteUrl(null);
    setCopied(false);
  };

  const handleClose = () => {
    resetLocal();
    create.reset(); // never leave raw secrets in mutation cache
    invite.reset();
    onClose();
  };

  const submit = async () => {
    if (!form.full_name.trim() || !form.phone.trim() || !form.branch_id) {
      toast.error("Ism va familiya, telefon raqami va filial majburiy.");
      return;
    }
    if (form.salary && Number(form.salary) <= 0) {
      toast.error("Maosh noldan katta bo‘lishi kerak.");
      return;
    }
    if (form.bonus && Number(form.bonus) <= 0) {
      toast.error("Bonus noldan katta bo‘lishi kerak.");
      return;
    }
    if ((form.work_start || form.work_end) && !workDays.length) {
      toast.error("Ish kunlarini tanlang yoki ish vaqtini bo‘sh qoldiring.");
      return;
    }
    // Video flow has phone + name; username is derived, not a second required field.
    const digits = form.phone.replace(/\D/g, "");
    const username = digits.slice(-12) || `emp_${Date.now().toString(36)}`;
    try {
      const employee = await create.mutateAsync({
        full_name: form.full_name.trim(),
        username,
        phone: form.phone.trim(),
        additional_phone: form.additional_phone.trim(),
        birth_date: form.birth_date || undefined,
        position: form.position.trim(),
        branch_id: form.branch_id,
        hire_date: form.hire_date,
        notes: form.notes.trim(),
        salary: form.salary ? { base_salary: form.salary, salary_type: "MONTHLY" } : undefined,
        schedule:
          form.work_start && form.work_end && workDays.length
            ? { start: form.work_start, end: form.work_end, weekdays: workDays }
            : undefined,
        bonus: form.bonus ? { amount: form.bonus, reason: "Boshlang‘ich bonus" } : undefined,
      });
      const generatedPassword = employee.temporary_password;
      create.reset(); // raw password was returned once; clear React Query mutation state
      setTemporaryPassword(generatedPassword);
      setCopied(false);

      // Telegram invitation is optional; independently, first login uses phone + temporary password.
      try {
        const result = await invite.mutateAsync({
          id: employee.employee_id,
          branchId: form.branch_id,
        });
        invite.reset();
        setInviteUrl(result.invitation_url);
      } catch {
        // employee + password remain usable; invitation error already surfaced
      }
    } catch {
      // mutation hooks surface the error via toast
    }
  };

  const copyPassword = async () => {
    if (!temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setCopied(true);
    } catch {
      toast.error("Nusxalash amalga oshmadi. Qo‘lda nusxalab oling.");
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} title="Xodim qo‘shish" size="lg">
      {!temporaryPassword ? (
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
            <Label htmlFor="emp-phone">Telefon raqami</Label>
            <Input
              id="emp-phone"
              type="tel"
              placeholder="+998"
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="emp-additional-phone">Qo‘shimcha raqam</Label>
            <Input
              id="emp-additional-phone"
              type="tel"
              value={form.additional_phone}
              onChange={(e) => set("additional_phone", e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="emp-birth-date">Tug‘ilgan sana</Label>
            <Input
              id="emp-birth-date"
              type="date"
              value={form.birth_date}
              onChange={(e) => set("birth_date", e.target.value)}
            />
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
          <fieldset className="space-y-3 rounded-input border border-fog p-3">
            <legend className="px-1 text-label font-semibold text-ink">Ish sharti</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="emp-work-start">Ish boshlanishi</Label>
                <Input
                  id="emp-work-start"
                  type="time"
                  value={form.work_start}
                  onChange={(e) => set("work_start", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="emp-work-end">Ish tugashi</Label>
                <Input
                  id="emp-work-end"
                  type="time"
                  value={form.work_end}
                  onChange={(e) => set("work_end", e.target.value)}
                />
              </div>
            </div>
            <div>
              <p className="text-label text-ink">Ish kunlari</p>
              <div className="mt-1 flex flex-wrap gap-2">
                {WEEKDAYS.map((day) => (
                  <label
                    key={day.value}
                    className="flex min-h-11 items-center gap-2 rounded-input border border-fog px-3 text-label text-ink"
                  >
                    <input
                      type="checkbox"
                      className="h-5 w-5 accent-indigo"
                      checked={workDays.includes(day.value)}
                      onChange={() =>
                        setWorkDays((previous) =>
                          previous.includes(day.value)
                            ? previous.filter((value) => value !== day.value)
                            : [...previous, day.value].sort(),
                        )
                      }
                    />
                    {day.label}
                  </label>
                ))}
              </div>
            </div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="emp-salary">Oylik maosh (UZS)</Label>
              <Input
                id="emp-salary"
                type="number"
                inputMode="decimal"
                min={0}
                value={form.salary}
                onChange={(e) => set("salary", e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="emp-bonus">Bonus (UZS, ixtiyoriy)</Label>
              <Input
                id="emp-bonus"
                type="number"
                inputMode="decimal"
                min={0}
                value={form.bonus}
                onChange={(e) => set("bonus", e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="emp-notes">Izoh</Label>
            <Input
              id="emp-notes"
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={handleClose} type="button">
              Yopish
            </Button>
            <Button onClick={() => void submit()} disabled={busy} type="button">
              {busy ? "Saqlanmoqda…" : "Xodim yaratish"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-base text-ink-600">
            Xodim yaratildi. Xodim o‘z telefon raqami va quyidagi vaqtinchalik parol bilan kiradi,
            birinchi kirishda doimiy parol o‘rnatadi.
          </p>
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
          {inviteUrl && (
            <p className="rounded-input bg-powder p-3 text-label text-ink" role="status">
              Telegram taklif havolasi ham yaratildi.
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => void copyPassword()}>
              {copied ? <Check size={18} /> : <Copy size={18} />}{" "}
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
