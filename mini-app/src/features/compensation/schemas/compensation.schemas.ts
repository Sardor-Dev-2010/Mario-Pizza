/**Zod schemas for compensation forms.*/

import { z } from "zod";

export const salarySchema = z
  .object({
    employee_id: z.string().uuid("Xodim tanlanishi shart"),
    branch_id: z.string().uuid("Filial tanlanishi shart"),
    salary_type: z.enum(["MONTHLY", "HOURLY"]),
    base_salary: z.string().optional(),
    hourly_rate: z.string().optional(),
    effective_from: z.string().min(1, "Sana kiritilishi shart"),
    effective_until: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.salary_type === "MONTHLY" && (!value.base_salary || Number(value.base_salary) <= 0)) {
      ctx.addIssue({
        code: "custom",
        path: ["base_salary"],
        message: "Oylik maosh ijobiy bo‘lishi kerak",
      });
    }
    if (value.salary_type === "HOURLY" && (!value.hourly_rate || Number(value.hourly_rate) <= 0)) {
      ctx.addIssue({
        code: "custom",
        path: ["hourly_rate"],
        message: "Soatlik stavka ijobiy bo‘lishi kerak",
      });
    }
  });

export const adjustmentSchema = z.object({
  employee_id: z.string().uuid("Xodim tanlanishi shart"),
  branch_id: z.string().uuid("Filial tanlanishi shart"),
  adjustment_type: z.enum(["BONUS", "DEDUCTION"]),
  amount: z.string().refine((value) => Number(value) > 0, "Miqdor ijobiy bo‘lishi kerak"),
  reason: z.string().trim().min(3, "Sabab kamida 3 belgi bo‘lishi kerak").max(2000),
  reason_code: z.string().trim().max(32).optional(),
  effective_date: z.string().min(1, "Sana kiritilishi shart"),
});

export const periodSchema = z.object({
  branch_id: z.string().uuid("Filial tanlanishi shart"),
  period_start: z.string().min(1),
  period_end: z.string().min(1),
});

export const policySchema = z
  .object({
    currency: z.enum(["UZS", "USD"]),
    monthly_proration: z.enum(["FULL_PERIOD", "CALENDAR_DAYS", "SCHEDULED_DAYS"]),
    minutes_per_hour: z.number().int().min(1).optional(),
    working_days_per_month: z.number().int().min(1).optional(),
    hours_per_day: z.number().int().min(1).optional(),
    overtime_enabled: z.boolean().optional(),
    overtime_multiplier: z
      .string()
      .optional()
      .refine(
        (value) => !value || (Number(value) > 0 && Number(value) <= 10),
        "Koeffitsiyent 0 dan katta va 10 dan kichik bo‘lishi kerak",
      ),
  })
  .superRefine((values, ctx) => {
    if (values.overtime_enabled && !values.overtime_multiplier) {
      ctx.addIssue({
        code: "custom",
        path: ["overtime_multiplier"],
        message: "Qo‘shimcha ish vaqti yoqilganda koeffitsiyent kiritilishi shart",
      });
    }
  });
export type SalaryPayloadShape = z.input<typeof salarySchema>;
export type AdjustmentPayloadShape = z.input<typeof adjustmentSchema>;
export type PeriodPayloadShape = z.input<typeof periodSchema>;
export type PolicyPayloadShape = z.input<typeof policySchema>;
