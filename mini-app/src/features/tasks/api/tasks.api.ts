/**Task API client.*/

import { api } from "@/services/api/client";
import { endpoints } from "@/services/api/endpoints";

import type { Paginated, TaskDashboard, TaskDetail, TaskHistoryEntry, TaskRow } from "../types";

type Params = Record<string, string | number | boolean | undefined>;

export interface TaskCreatePayload {
  branch_id: string;
  title: string;
  description?: string;
  category?: string;
  priority?: string;
  start_at: string;
  due_at: string;
  assignees?: string[];
  checklist?: string[];
}

export const tasksApi = {
  list: (params?: Params) => api.get<Paginated<TaskRow>>(endpoints.tasks.list, { params }),
  create: (payload: TaskCreatePayload) => api.post<TaskDetail>(endpoints.tasks.list, payload),
  detail: (id: string) => api.get<TaskDetail>(endpoints.tasks.detail(id)),
  update: (id: string, payload: Partial<TaskCreatePayload>) =>
    api.patch<TaskDetail>(endpoints.tasks.detail(id), payload),
  action: (id: string, action: string, payload?: object) =>
    api.post<TaskDetail>(endpoints.tasks.action(id, action), payload),
  assign: (id: string, employee_id: string) =>
    api.post<{ id: string; status: string }>(endpoints.tasks.assignments(id), { employee_id }),
  reassign: (id: string, from_employee_id: string, to_employee_id: string) =>
    api.post<{ id: string; status: string }>(endpoints.tasks.reassign(id), {
      from_employee_id,
      to_employee_id,
    }),
  assignments: (id: string) => api.get<unknown[]>(endpoints.tasks.assignments(id)),
  checklist: (id: string) => api.get<unknown[]>(endpoints.tasks.checklist(id)),
  addChecklist: (
    id: string,
    payload: { title: string; is_required?: boolean; position?: number },
  ) => api.post<{ id: string }>(endpoints.tasks.checklist(id), payload),
  completeChecklist: (id: string, itemId: string) =>
    api.post<{ id: string; completed_at: string }>(
      endpoints.tasks.checklistItem(id, itemId, "complete"),
    ),
  comments: (id: string) => api.get<unknown[]>(endpoints.tasks.comments(id)),
  addComment: (id: string, message: string) =>
    api.post<unknown>(endpoints.tasks.comments(id), { message }),
  history: (id: string) => api.get<TaskHistoryEntry[]>(endpoints.tasks.history(id)),
  myTasks: (params?: Params) => api.get<Paginated<TaskRow>>(endpoints.tasks.my, { params }),
  myTaskDetail: (id: string) => api.get<TaskDetail>(endpoints.tasks.myDetail(id)),
  dashboard: () => api.get<TaskDashboard>(endpoints.tasks.dashboard),
  report: (name: string, params?: Params) =>
    api.get<{ rows?: unknown[]; average_completion_minutes?: number }>(
      endpoints.tasks.report(name),
      { params },
    ),
};
