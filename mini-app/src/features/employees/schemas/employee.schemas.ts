/**Zod schemas for Employee 360 forms.*/

import { z } from "zod";

export const employeeEditSchema = z.object({
  full_name: z.string().trim().min(2, "Ism kamida 2 belgi bo‘lishi kerak").max(255),
  email: z.union([z.string().email("Noto‘g‘ri email"), z.literal("")]).optional(),
  phone: z.string().trim().max(32).optional(),
  position: z.string().trim().min(2, "Lavozim kiritilishi shart").max(120).optional(),
  notes: z.string().max(2000).optional(),
});

export type EmployeeEditValues = z.infer<typeof employeeEditSchema>;

export const employeeStatusSchema = z.object({
  status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED", "TERMINATED"]),
  reason: z.string().trim().max(500).optional(),
});

export type EmployeeStatusValues = z.infer<typeof employeeStatusSchema>;

export const employeeRoleSchema = z.object({
  role: z.enum(["EMPLOYEE", "MANAGER", "OWNER"]),
});
