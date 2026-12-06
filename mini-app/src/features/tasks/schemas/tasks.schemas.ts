/**Task form schemas.*/

import { z } from "zod";

export const taskCreateSchema = z
  .object({
    branch_id: z.string().uuid("Filial tanlanishi shart"),
    title: z.string().trim().min(3, "Nomi kamida 3 belgi bo‘lishi kerak").max(255),
    description: z.string().max(5000).optional(),
    category: z.string().optional(),
    priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]),
    start_at: z.string().min(1),
    due_at: z.string().min(1),
    assignees: z.array(z.string().uuid()).optional(),
    checklist: z.array(z.string().trim().min(1)).optional(),
  })
  .refine((value) => new Date(value.due_at) > new Date(value.start_at), {
    path: ["due_at"],
    message: "Muddat boshlanish vaqtidan keyin bo‘lishi kerak",
  });

export const commentSchema = z.object({
  message: z.string().trim().min(1, "Izoh yozing").max(5000),
});

export const rejectSchema = z.object({
  reason: z.string().trim().min(3, "Sabab kamida 3 belgi bo‘lishi kerak"),
});

export type TaskCreateValues = z.infer<typeof taskCreateSchema>;
