import { humanizedCopy } from "@/utils/copy";
/**TanStack Query hooks for tasks.*/

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { errorMessage } from "@/services/api/client";
import { toast } from "@/stores/ui";

import { tasksApi } from "../api/tasks.api";

export const taskKeys = {
  all: ["tasks"] as const,
  list: (params?: Record<string, string | number | boolean | undefined>) =>
    ["tasks", "list", params] as const,
  detail: (id: string) => ["tasks", "detail", id] as const,
  my: (params?: Record<string, string | number | boolean | undefined>) =>
    ["tasks", "my", params] as const,
  dashboard: ["tasks", "dashboard"] as const,
  report: (name: string) => ["tasks", "report", name] as const,
};

export function useTasks(params?: Record<string, string | number | boolean | undefined>) {
  return useQuery({
    queryKey: taskKeys.list(params),
    queryFn: () => tasksApi.list(params),
    placeholderData: (prev) => prev,
  });
}

export function useTask(id: string) {
  return useQuery({
    queryKey: taskKeys.detail(id),
    queryFn: () => tasksApi.detail(id),
    enabled: Boolean(id),
  });
}

export function useMyTasks(params?: Record<string, string | number | boolean | undefined>) {
  return useQuery({
    queryKey: taskKeys.my(params),
    queryFn: () => tasksApi.myTasks(params),
    placeholderData: (prev) => prev,
  });
}

export function useTaskDashboard() {
  return useQuery({ queryKey: taskKeys.dashboard, queryFn: tasksApi.dashboard });
}

export function useTaskReport(name: string) {
  return useQuery({ queryKey: taskKeys.report(name), queryFn: () => tasksApi.report(name) });
}

function useInvalidate() {
  const client = useQueryClient();
  return () => void client.invalidateQueries({ queryKey: taskKeys.all });
}

export function useCreateTask() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: tasksApi.create,
    onSuccess: () => {
      toast.success("Vazifa yaratildi");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useUpdateTask(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (payload: Partial<Parameters<typeof tasksApi.create>[0]>) =>
      tasksApi.update(id, payload),
    onSuccess: () => {
      toast.success(humanizedCopy.taskUpdated);
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useTaskAction() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, action, payload }: { id: string; action: string; payload?: object }) =>
      tasksApi.action(id, action, payload),
    onSuccess: (_data, variables) => {
      const labels: Record<string, string> = {
        publish: "Vazifa ochildi",
        start: "Ish boshlandi",
        submit: "Tekshirishga yuborildi",
        verify: "Vazifa tasdiqlandi",
        reject: "Vazifa rad etildi",
        cancel: "Vazifa bekor qilindi",
      };
      toast.success(labels[variables.action] ?? "Bajarildi");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useAssignTask(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (employeeId: string) => tasksApi.assign(id, employeeId),
    onSuccess: () => {
      toast.success("Xodim tayinlandi");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useAddChecklist(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (title: string) => tasksApi.addChecklist(id, { title, is_required: true }),
    onSuccess: () => {
      toast.success(humanizedCopy.checklistAdded);
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useCompleteChecklist(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (itemId: string) => tasksApi.completeChecklist(id, itemId),
    onSuccess: () => {
      toast.success("Band bajarildi");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useAddComment(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (message: string) => tasksApi.addComment(id, message),
    onSuccess: () => {
      toast.success(humanizedCopy.commentAdded);
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
