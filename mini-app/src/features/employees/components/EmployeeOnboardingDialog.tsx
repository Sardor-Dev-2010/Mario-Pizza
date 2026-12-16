/**Manager employee onboarding: create EMPLOYEE + one-time password; issue optional invite.*/

import { Check, Copy, KeyRound, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { toast } from "@/stores/ui";
import { todayIso } from "@/utils/format";

import { useChangeRole, useCreateEmployee, useInviteEmployee } from "../hooks/employee.queries";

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
  role = "EMPLOYEE",
}: {
  open: boolean;
  onClose: () => void;
  branches: BranchOption[];
  /**OWNER-only manager creation: create the user, then promote to MANAGER. */
  role?: "EMPLOYEE" | "MANAGER";
}) {
  const create = useCreateEmployee();
  const invite = useInviteEmployee();
  const changeRole = useChangeRole();
  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    additional_phone: "",
    birth_date: "",
    position: role === "MANAGER" ? "Menejer" : "Xodim",
    branch_id: branches[0]?.id ?? "",
    hire_date: todayIso(),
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
  // Branches load asynchronously and the dialog stays mounted: keep the selected
  // branch valid instead of freezing the first render's empty value.
  useEffect(() => {
    setForm((previous) => {
      if (previous.branch_id && branches.some((branch) => branch.id === previous.branch_id)) {
        return previous;
      }
      const fallback = branches[0]?.id ?? "";
      return previous.branch_id === fallback ? previous : { ...previous, branch_id: fallback };
    });
  }, [branches]);
  const set = (key: keyof typeof form, value: string) =>
    setForm((previous) => ({ ...previous, [key]: value }));
  const busy = create.isPending || invite.isPending || changeRole.isPending;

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
        role,
      });
      const generatedPassword = employee.temporary_password;
      create.reset(); // raw password was returned once; clear React Query mutation state
      // Backend always creates an EMPLOYEE; promote only after creation succeeds.
      if (role === "MANAGER") {
        await changeRole.mutateAsync({ id: employee.employee_id, role: "MANAGER" });
      }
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
    <Dialog
      open={open}
      onClose={handleClose}
      title={role === "MANAGER" ? "Menejer qo‘shish" : "Xodim qo‘shish"}
      size="lg"
    >
      {!temporaryPassword ? (
        <div className="space-y-5">
          <section className="space-y-3" aria-label="Asosiy ma’lumotlar">
            <h3 className="text-label text-ink-600">Asosiy ma’lumotlar</h3>
            <Field label="Ism va familiya" htmlFor="emp-fullname">
              <Input
                value={form.full_name}
                onChange={(e) => set("full_name", e.target.value)}
                autoComplete="name"
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Telefon raqami" htmlFor="emp-phone">
                <Input
                  type="tel"
                  placeholder="+998"
                  value={form.phone}
                  onChange={(e) => set("phone", e.target.value)}
                  autoComplete="tel"
                />
              </Field>
              <Field label="Qo‘shimcha raqam" htmlFor="emp-additional-phone">
                <Input
                  type="tel"
                  value={form.additional_phone}
                  onChange={(e) => set("additional_phone", e.target.value)}
                />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Tug‘ilgan sana" htmlFor="emp-birth-date">
                <Input
                  type="date"
                  value={form.birth_date}
                  onChange={(e) => set("birth_date", e.target.value)}
                />
              </Field>
              <Field label="Lavozim" htmlFor="emp-position">
                <Input value={form.position} onChange={(e) => set("position", e.target.value)} />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Taklif filiali" htmlFor="emp-branch">
                <Select value={form.branch_id} onChange={(e) => set("branch_id", e.target.value)}>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Ishga kirgan sana" htmlFor="emp-hire">
                <Input
                  type="date"
                  value={form.hire_date}
                  onChange={(e) => set("hire_date", e.target.value)}
                />
              </Field>
            </div>
          </section>

          <fieldset className="space-y-3 rounded-card border border-fog p-4">
            <legend className="px-1 text-label text-ink-600">Ish sharti</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Ish boshlanishi" htmlFor="emp-work-start">
                <Input
                  type="time"
                  value={form.work_start}
                  onChange={(e) => set("work_start", e.target.value)}
                />
              </Field>
              <Field label="Ish tugashi" htmlFor="emp-work-end">
                <Input
                  type="time"
                  value={form.work_end}
                  onChange={(e) => set("work_end", e.target.value)}
                />
              </Field>
            </div>
            <div>
              <p className="mb-1 text-label text-ink-600" id="emp-workdays-label">
                Ish kunlari
              </p>
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-labelledby="emp-workdays-label"
              >
                {WEEKDAYS.map((day) => (
                  <label key={day.value} className="cursor-pointer">
                    <input
                      type="checkbox"
                      className="peer sr-only"
                      checked={workDays.includes(day.value)}
                      onChange={() =>
                        setWorkDays((previous) =>
                          previous.includes(day.value)
                            ? previous.filter((value) => value !== day.value)
                            : [...previous, day.value].sort(),
                        )
                      }
                    />
                    <span className="flex min-h-11 items-center rounded-pill border border-fog bg-white px-4 text-label text-ink-600 transition-colors duration-brand hover:bg-mist peer-checked:border-indigo peer-checked:bg-indigo peer-checked:text-white peer-focus-visible:ring-4 peer-focus-visible:ring-cornflower">
                      {day.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </fieldset>

          <section className="space-y-3" aria-label="To‘lov">
            <h3 className="text-label text-ink-600">To‘lov</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Oylik maosh (UZS)" htmlFor="emp-salary">
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={form.salary}
                  onChange={(e) => set("salary", e.target.value)}
                />
              </Field>
              <Field label="Bonus (UZS, ixtiyoriy)" htmlFor="emp-bonus">
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={form.bonus}
                  onChange={(e) => set("bonus", e.target.value)}
                />
              </Field>
            </div>
            <Field label="Izoh" htmlFor="emp-notes">
              <Input value={form.notes} onChange={(e) => set("notes", e.target.value)} />
            </Field>
          </section>

          <DialogFooter className="mt-0">
            <Button variant="secondary" onClick={handleClose} type="button">
              Yopish
            </Button>
            <Button onClick={() => void submit()} loading={busy} type="button">
              {role === "MANAGER" ? "Menejer yaratish" : "Xodim yaratish"}
            </Button>
          </DialogFooter>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-present-bg text-present"
            >
              <Check size={20} />
            </span>
            <p className="text-base text-ink-600">
              {role === "MANAGER" ? "Menejer yaratildi." : "Xodim yaratildi."}{" "}
              {role === "MANAGER" ? "Menejer" : "Xodim"} o‘z telefon raqami va quyidagi vaqtinchalik
              parol bilan kiradi, birinchi kirishda doimiy parol o‘rnatadi.
            </p>
          </div>
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-input border border-fog bg-mist p-3"
            role="status"
          >
            <span className="flex items-center gap-2 text-label text-ink-600">
              <KeyRound size={16} aria-hidden="true" /> Vaqtinchalik parol
            </span>
            <p className="break-all font-mono text-base font-semibold text-ink">
              {temporaryPassword}
            </p>
          </div>
          <p className="flex items-start gap-2 text-label text-brand-600" role="alert">
            <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              Bu parol faqat bir marta ko‘rsatiladi. Uni xodimga yetkazing. Birinchi kirishda doimiy
              parol o‘rnatiladi.
            </span>
          </p>
          <p className="text-caption text-ink-600">
            Muddati 72 soat. Dialog yopilgach ko‘rib bo‘lmaydi.
          </p>
          {inviteUrl && (
            <p className="rounded-input bg-mist p-3 text-label text-ink" role="status">
              Telegram taklif havolasi ham yaratildi.
            </p>
          )}
          <DialogFooter className="mt-0">
            <Button variant="secondary" type="button" onClick={() => void copyPassword()}>
              {copied ? <Check size={18} /> : <Copy size={18} />}{" "}
              {copied ? "Nusxalandi" : "Nusxalash"}
            </Button>
            <Button type="button" onClick={handleClose}>
              Yopish
            </Button>
          </DialogFooter>
        </div>
      )}
    </Dialog>
  );
}
