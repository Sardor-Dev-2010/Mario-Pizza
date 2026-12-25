/**Employee 360 edit, status and role dialogs with validated forms.*/

import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";

import { useChangeRole, useChangeStatus, useUpdateEmployee } from "../hooks/employee.queries";
import {
  employeeEditSchema,
  employeeRoleSchema,
  employeeStatusSchema,
  type EmployeeEditValues,
} from "../schemas/employee.schemas";
import type { EmployeeProfileData, EmploymentStatus } from "../types";

export function EmployeeEditDialog({
  employee,
  open,
  onClose,
}: {
  employee: EmployeeProfileData;
  open: boolean;
  onClose: () => void;
}) {
  const update = useUpdateEmployee(employee.employee_id);
  const form = useForm<EmployeeEditValues>({
    resolver: zodResolver(employeeEditSchema),
    defaultValues: {
      full_name: employee.full_name,
      email: employee.email ?? "",
      phone: employee.profile.phone ?? "",
      position: employee.profile.position ?? "",
      notes: employee.profile.notes ?? "",
    },
  });

  return (
    <Dialog open={open} onClose={onClose} title="Xodim ma’lumotlarini tahrirlash" size="lg">
      <form
        onSubmit={form.handleSubmit(async (values) => {
          await update.mutateAsync({
            full_name: values.full_name,
            email: values.email || null,
            phone: values.phone,
            position: values.position,
            notes: values.notes,
          });
          onClose();
        })}
        className="space-y-4"
      >
        <Field
          label="To‘liq ism"
          htmlFor="edit-full-name"
          error={form.formState.errors.full_name?.message}
          required
        >
          <Input {...form.register("full_name")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Lavozim"
            htmlFor="edit-position"
            error={form.formState.errors.position?.message}
          >
            <Input {...form.register("position")} />
          </Field>
          <Field label="Telefon" htmlFor="edit-phone">
            <Input type="tel" {...form.register("phone")} />
          </Field>
        </div>
        <Field label="Email" htmlFor="edit-email" error={form.formState.errors.email?.message}>
          <Input type="email" {...form.register("email")} />
        </Field>
        <Field label="Izoh" htmlFor="edit-notes" hint="Ichki izoh; xodimga ko‘rinmaydi.">
          <Textarea {...form.register("notes")} />
        </Field>
        <p className="flex items-start gap-2 rounded-input bg-mist p-3 text-caption text-ink-600">
          <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          Rol va ruxsatlar faqat biznes egasi tomonidan boshqariladi.
        </p>
        <DialogFooter className="mt-0">
          <Button type="button" variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" loading={update.isPending}>
            Saqlash
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

export function EmployeeStatusDialog({
  employee,
  open,
  onClose,
}: {
  employee: EmployeeProfileData;
  open: boolean;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<EmploymentStatus>(employee.profile.employment_status);
  const [reason, setReason] = useState("");
  const mutation = useChangeStatus(employee.employee_id);
  const parsed = employeeStatusSchema.safeParse({ status, reason });

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={async () => {
        await mutation.mutateAsync({ status, reason });
        onClose();
      }}
      title="Ish holatini o‘zgartirish"
      description="Bu harakat auditga yoziladi. Tarixiy davomat va smena yozuvlari saqlanadi."
      confirmLabel="O‘zgartirish"
      destructive={status !== "ACTIVE"}
    >
      <div className="space-y-4">
        <Field label="Holat" htmlFor="status-select" hint="O‘zgarish audit tarixiga yoziladi.">
          <Select
            value={status}
            onChange={(event) => setStatus(event.target.value as EmploymentStatus)}
          >
            <option value="ACTIVE">Faol</option>
            <option value="INACTIVE">Faol emas</option>
            <option value="SUSPENDED">To‘xtatilgan</option>
            <option value="TERMINATED">Ishdan chiqarilgan</option>
          </Select>
        </Field>
        <Field
          label="Sabab"
          htmlFor="status-reason"
          hint="Ixtiyoriy, 500 belgigacha."
          error={!parsed.success ? "Sabab 500 belgidan oshmasligi kerak" : undefined}
        >
          <Input
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Masalan: ta’til yoki ichki o‘tkazish…"
          />
        </Field>
      </div>
    </ConfirmDialog>
  );
}

export function EmployeeRoleDialog({
  employee,
  open,
  onClose,
}: {
  employee: EmployeeProfileData;
  open: boolean;
  onClose: () => void;
}) {
  const [role, setRole] = useState<"EMPLOYEE" | "MANAGER" | "OWNER">(employee.role);
  const mutation = useChangeRole(employee.employee_id);
  const valid = employeeRoleSchema.safeParse({ role }).success;

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={async () => {
        if (valid) await mutation.mutateAsync(role);
        onClose();
      }}
      title="Rolni o‘zgartirish"
      description="Faqat biznes egasi bajarishi mumkin. O‘zgarish auditga yoziladi."
      confirmLabel="Saqlash"
      destructive={role === "OWNER"}
    >
      <Field
        label="Yangi rol"
        htmlFor="role-select"
        hint="Rol xodimning boshqaruv panelidagi imkoniyatlarini belgilaydi."
        error={!valid ? "Noto‘g‘ri rol" : undefined}
      >
        <Select value={role} onChange={(event) => setRole(event.target.value as typeof role)}>
          <option value="EMPLOYEE">Xodim</option>
          <option value="MANAGER">Menejer</option>
          <option value="OWNER">Biznes egasi</option>
        </Select>
      </Field>
    </ConfirmDialog>
  );
}
