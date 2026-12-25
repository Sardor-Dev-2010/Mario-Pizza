/**Manager employee onboarding: create EMPLOYEE + one-time password; issue optional invite.*/

import { useQuery } from "@tanstack/react-query";
import { Check, Copy, KeyRound, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Checkbox, Input, Select } from "@/components/ui/input";
import { useCompensationPolicy } from "@/features/compensation/hooks/compensation.queries";
import { departmentsApi } from "@/services/api/departments";
import { asRows } from "@/hooks";
import { toast } from "@/stores/ui";
import { formatAmount, todayIso } from "@/utils/format";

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
    last_name: "",
    first_name: "",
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
    salary_currency: "UZS",
    bonus: "",
    workplace: "",
    department_id: "",
    work_schedule_type: "STANDARD",
    lunch_break: "",
    salary_type: "MONTHLY",
    penalty_bonus_template: "",
  });
  const [restDayPay, setRestDayPay] = useState(false);
  const [commissionEnabled, setCommissionEnabled] = useState(false);
  const [commissionPercent, setCommissionPercent] = useState("4");
  const [isCourier, setIsCourier] = useState(false);
  // With a branch policy the salary currency is fixed by it. Without a policy
  // the salary is still allowed - the user picks the currency explicitly, which
  // is exactly what the backend contract requires.
  const policy = useCompensationPolicy(form.branch_id || undefined);
  const policyCurrency = policy.data?.currency ?? "";
  const missingPolicy = policy.isSuccess && !policyCurrency;
  const needsCurrencyChoice = Boolean(form.salary) && missingPolicy;
  // A bonus becomes a compensation adjustment, which the backend can only
  // create when the branch declares its currency.
  const bonusNeedsPolicy = Boolean(form.bonus) && missingPolicy;
  // Same number means a monthly pay or an hourly rate: say which one, and show
  // the grouped amount so 1000000 is never read as 10 000 00.
  const salaryCurrency = policyCurrency || (needsCurrencyChoice ? form.salary_currency : "");
  const salaryLabel = form.salary_type === "HOURLY" ? "Soatlik stavka" : "Oylik maosh";
  const salaryValue = Number(form.salary);
  const salaryHint =
    (form.salary_type === "HOURLY" ? "1 soat uchun summa." : "1 oy uchun summa.") +
    (Number.isFinite(salaryValue) && salaryValue > 0
      ? ` = ${formatAmount(salaryValue)} ${salaryCurrency}`.trimEnd()
      : "");
  const submitting = useRef(false);
  const departments = useQuery({
    queryKey: ["departments", "list"],
    queryFn: () => departmentsApi.list({ is_active: true, page_size: 100 }),
    enabled: open,
  });
  const departmentOptions = asRows(departments.data).map((item) => ({
    id: item.id as string,
    name: item.name as string,
  }));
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
    // The button only turns disabled after React Query re-renders; a fast second
    // click would otherwise fire a second request and a second error toast.
    if (submitting.current) return;
    if (
      !form.last_name.trim() ||
      !form.first_name.trim() ||
      !form.phone.trim() ||
      !form.branch_id
    ) {
      toast.error("Familiya, ism, telefon raqami va filial majburiy.");
      return;
    }
    if (commissionEnabled) {
      const percent = Number(commissionPercent);
      if (!Number.isFinite(percent) || percent <= 0 || percent > 100) {
        toast.error("Foiz 0 dan katta va 100 dan kichik bo‘lishi kerak.");
        return;
      }
    }
    if (form.salary && Number(form.salary) <= 0) {
      toast.error("Maosh noldan katta bo‘lishi kerak.");
      return;
    }
    if (form.bonus && Number(form.bonus) <= 0) {
      toast.error("Bonus noldan katta bo‘lishi kerak.");
      return;
    }
    if (bonusNeedsPolicy) {
      toast.error(
        "Bonus uchun filialda valyuta siyosati kerak. «Oylik» bo‘limida sozlang yoki bonusni bo‘sh qoldiring.",
      );
      document.getElementById("emp-bonus")?.focus();
      return;
    }
    if ((form.work_start || form.work_end) && !workDays.length) {
      toast.error("Ish kunlarini tanlang yoki ish vaqtini bo‘sh qoldiring.");
      return;
    }
    // Video flow has phone + name; username is derived, not a second required field.
    const digits = form.phone.replace(/\D/g, "");
    const username = digits.slice(-12) || `emp_${Date.now().toString(36)}`;
    submitting.current = true;
    try {
      const employee = await create.mutateAsync({
        // Official Uzbek order: family name first, then given name.
        full_name: `${form.last_name.trim()} ${form.first_name.trim()}`,
        username,
        phone: form.phone.trim(),
        additional_phone: form.additional_phone.trim(),
        birth_date: form.birth_date || undefined,
        position: form.position.trim(),
        branch_id: form.branch_id,
        hire_date: form.hire_date,
        notes: form.notes.trim(),
        salary: form.salary
          ? {
              base_salary: form.salary,
              salary_type: form.salary_type,
              // Only sent when the branch has no policy; otherwise the backend
              // takes the policy currency and a mismatch would be rejected.
              currency: needsCurrencyChoice ? form.salary_currency : undefined,
            }
          : undefined,
        workplace: form.workplace,
        department_id: form.department_id || undefined,
        work_schedule_type: form.work_schedule_type,
        lunch_break: form.lunch_break,
        penalty_bonus_template: form.penalty_bonus_template,
        rest_day_pay_enabled: restDayPay,
        commission_percent: commissionEnabled ? Number(commissionPercent) : undefined,
        is_courier: isCourier,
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
    } finally {
      submitting.current = false;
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
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Familiya" htmlFor="emp-lastname" required>
                <Input
                  value={form.last_name}
                  onChange={(e) => set("last_name", e.target.value)}
                  placeholder="Masalan: Nurboyev"
                  autoComplete="family-name"
                />
              </Field>
              <Field label="Ism" htmlFor="emp-firstname" required>
                <Input
                  value={form.first_name}
                  onChange={(e) => set("first_name", e.target.value)}
                  placeholder="Masalan: Bahodir"
                  autoComplete="given-name"
                />
              </Field>
            </div>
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

          <section className="space-y-3" aria-label="Ish joyi">
            <h3 className="text-label text-ink-600">Ish joyi</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Ishxona" htmlFor="emp-workplace">
                <Input
                  id="emp-workplace"
                  value={form.workplace}
                  onChange={(e) => set("workplace", e.target.value)}
                  placeholder="Ish joyi tavsifi…"
                />
              </Field>
              <Field label="Bo‘lim" htmlFor="emp-department">
                <Select
                  id="emp-department"
                  value={form.department_id}
                  onChange={(e) => set("department_id", e.target.value)}
                >
                  <option value="">Bo‘lim tanlanmagan</option>
                  {departmentOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </section>

          <fieldset className="space-y-3 rounded-card border border-fog p-4">
            <legend className="px-1 text-label text-ink-600">Ish sharti</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Ish vaqti turlari" htmlFor="emp-schedule-type">
                <Select
                  id="emp-schedule-type"
                  value={form.work_schedule_type}
                  onChange={(e) => set("work_schedule_type", e.target.value)}
                >
                  <option value="STANDARD">Oddiy ish vaqti</option>
                  <option value="SPECIAL">Maxsus ish vaqti</option>
                  <option value="FLEXIBLE">Erkin ish vaqti</option>
                  <option value="SHIFT">Smena asosida</option>
                  <option value="CYCLE">Sikl asosida</option>
                </Select>
              </Field>
              <Field label="Tushlik vaqti holati" htmlFor="emp-lunch">
                <Select
                  id="emp-lunch"
                  value={form.lunch_break}
                  onChange={(e) => set("lunch_break", e.target.value)}
                >
                  <option value="">Tushlik vaqti yo‘q</option>
                  <option value="1_HOUR">Tushlik vaqti 1 soat</option>
                  <option value="30_MIN">Tushlik vaqti 30 daqiqa</option>
                </Select>
              </Field>
            </div>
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
              <Field label="Maosh turi" htmlFor="emp-salary-type">
                <Select
                  id="emp-salary-type"
                  value={form.salary_type}
                  onChange={(e) => set("salary_type", e.target.value)}
                >
                  {/* Backend supports exactly two types: MONTHLY and HOURLY. */}
                  <option value="MONTHLY">Oylik</option>
                  <option value="HOURLY">Soatlik</option>
                </Select>
              </Field>
              <Field
                label={`${salaryLabel}${salaryCurrency ? ` (${salaryCurrency})` : ""}`}
                htmlFor="emp-salary"
                hint={salaryHint}
              >
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  placeholder="Masalan: 5 000 000"
                  value={form.salary}
                  onChange={(e) => set("salary", e.target.value)}
                />
              </Field>
              {needsCurrencyChoice && (
                <Field
                  label="Maosh valyutasi"
                  htmlFor="emp-salary-currency"
                  hint="Filialda valyuta siyosati yo‘q; maosh uchun valyutani tanlang."
                >
                  <Select
                    value={form.salary_currency}
                    onChange={(e) => set("salary_currency", e.target.value)}
                  >
                    <option value="UZS">UZS — so‘m</option>
                    <option value="USD">USD — dollar</option>
                  </Select>
                </Field>
              )}
              <Field label="Bonus (ixtiyoriy)" htmlFor="emp-bonus">
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={form.bonus}
                  onChange={(e) => set("bonus", e.target.value)}
                />
              </Field>
              {bonusNeedsPolicy && (
                <p
                  role="alert"
                  className="rounded-input border border-late bg-late-bg p-3 text-label text-late sm:col-span-2"
                >
                  Bonus berish uchun filialda valyuta siyosati bo‘lishi kerak. «Oylik» bo‘limida
                  moliyaviy siyosatni sozlang yoki bonusni bo‘sh qoldiring.
                </p>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Jarima va bonuslar" htmlFor="emp-template">
                <Select
                  id="emp-template"
                  value={form.penalty_bonus_template}
                  onChange={(e) => set("penalty_bonus_template", e.target.value)}
                >
                  <option value="">Shablon tanlanmagan</option>
                  <option value="ASOSIY">Asosiy shablon</option>
                  <option value="INDIVIDUAL">Individual sozlash</option>
                </Select>
              </Field>
              <label className="flex min-h-11 items-end gap-2 pb-2 text-label text-ink-600">
                <Checkbox
                  checked={restDayPay}
                  onChange={(e) => setRestDayPay(e.target.checked)}
                  aria-label="Dam olish kuni uchun maosh"
                />
                Dam olish kuni uchun maosh
              </label>
            </div>
            <div className="grid gap-3 rounded-input border border-fog bg-mist/50 p-3 sm:grid-cols-2">
              <label className="flex min-h-11 items-center gap-2 text-label text-ink-600">
                <Checkbox
                  checked={commissionEnabled}
                  onChange={(e) => setCommissionEnabled(e.target.checked)}
                  aria-label="Foizli xodim (ofitsiant)"
                />
                Foizli xodim (ofitsiant) — minus/jarima yo‘q
              </label>
              {commissionEnabled && (
                <Field
                  label="Tushumdan foiz (%)"
                  htmlFor="emp-commission"
                  hint="Dam olish kuni va ishxonadan chiqishda ushlab qolinmaydi."
                >
                  <Input
                    id="emp-commission"
                    type="number"
                    inputMode="decimal"
                    min={0.01}
                    max={100}
                    step="0.01"
                    value={commissionPercent}
                    onChange={(e) => setCommissionPercent(e.target.value)}
                  />
                </Field>
              )}
              <label className="flex min-h-11 items-center gap-2 text-label text-ink-600 sm:col-span-2">
                <Checkbox
                  checked={isCourier}
                  onChange={(e) => setIsCourier(e.target.checked)}
                  aria-label="Yetkazuvchi (kuryer)"
                />
                Yetkazuvchi (kuryer) — ko‘chada ishlaydi, geofensdan tashqarida ham ish avtomatik
                boshlanadi
              </label>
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
              <Check size={20} aria-hidden="true" />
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
          </DialogFooter>
        </div>
      )}
    </Dialog>
  );
}
