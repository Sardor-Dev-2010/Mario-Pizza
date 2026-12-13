/**Employee 360 edit, status and role dialogs with validated forms.*/

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";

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
        className="space-y-3"
      >
        <div>
          <Label htmlFor="edit-full-name">To‘liq ism</Label>
          <Input id="edit-full-name" {...form.register("full_name")} />
          <FieldError message={form.formState.errors.full_name?.message} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="edit-position">Lavozim</Label>
            <Input id="edit-position" {...form.register("position")} />
            <FieldError message={form.formState.errors.position?.message} />
          </div>
          <div>
            <Label htmlFor="edit-phone">Telefon</Label>
            <Input id="edit-phone" {...form.register("phone")} />
          </div>
        </div>
        <div>
          <Label htmlFor="edit-email">Email</Label>
          <Input id="edit-email" type="email" {...form.register("email")} />
          <FieldError message={form.formState.errors.email?.message} />
        </div>
        <div>
          <Label htmlFor="edit-notes">Izoh</Label>
          <Textarea id="edit-notes" {...form.register("notes")} />
        </div>
        <p className="text-caption text-ink-600">
          Rol va ruxsatlar faqat administrator tomonidan boshqariladi.
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" disabled={update.isPending}>
            {update.isPending ? "Saqlanmoqda…" : "Saqlash"}
          </Button>
        </div>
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
      <div className="space-y-3">
        <div>
          <Label htmlFor="status-select">Holat</Label>
          <Select
            id="status-select"
            value={status}
            onChange={(event) => setStatus(event.target.value as EmploymentStatus)}
          >
            <option value="ACTIVE">Faol</option>
            <option value="INACTIVE">Faol emas</option>
            <option value="SUSPENDED">To‘xtatilgan</option>
            <option value="TERMINATED">Ishdan chiqarilgan</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="status-reason">Sabab</Label>
          <Input
            id="status-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Ixtiyoriy"
          />
          {!parsed.success && <FieldError message="Sabab 500 belgidan oshmasligi kerak" />}
        </div>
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
      <div>
        <Label htmlFor="role-select">Yangi rol</Label>
        <Select
          id="role-select"
          value={role}
          onChange={(event) => setRole(event.target.value as typeof role)}
        >
          <option value="EMPLOYEE">Xodim</option>
          <option value="MANAGER">Menejer</option>
          <option value="OWNER">Biznes egasi</option>
        </Select>
        {!valid && <FieldError message="Noto‘g‘ri rol" />}
      </div>
    </ConfirmDialog>
  );
}
