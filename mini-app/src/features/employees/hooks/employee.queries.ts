/**TanStack Query hooks for Employee 360.*/

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { errorMessage } from "@/services/api/client";
import { toast } from "@/stores/ui";

import { employeeApi, type EmployeeCreatePayload } from "../api/employee.api";
import type { EmployeeDirectoryParams, EmployeeHistoryParams } from "../types";

export const employeeKeys = {
  all: ["employees360"] as const,
  list: (params?: EmployeeDirectoryParams) => ["employees360", "list", params] as const,
  detail: (id: string) => ["employees360", "detail", id] as const,
  overview: (id: string, params?: object) => ["employees360", "overview", id, params] as const,
  attendance: (id: string, params?: EmployeeHistoryParams) =>
    ["employees360", "attendance", id, params] as const,
  shifts: (id: string, params?: EmployeeHistoryParams) =>
    ["employees360", "shifts", id, params] as const,
  breaks: (id: string, params?: EmployeeHistoryParams) =>
    ["employees360", "breaks", id, params] as const,
  productivity: (id: string, params?: EmployeeHistoryParams) =>
    ["employees360", "productivity", id, params] as const,
  activity: (id: string) => ["employees360", "activity", id] as const,
};

export function useEmployeeDirectory(params: EmployeeDirectoryParams) {
  return useQuery({
    queryKey: employeeKeys.list(params),
    queryFn: () => employeeApi.list(params),
    placeholderData: (previous) => previous,
  });
}

export function useEmployeeProfile(id: string) {
  return useQuery({
    queryKey: employeeKeys.detail(id),
    queryFn: () => employeeApi.detail(id),
    enabled: Boolean(id),
  });
}

export function useEmployeeOverview(id: string, params?: { date_from?: string; date_to?: string }) {
  return useQuery({
    queryKey: employeeKeys.overview(id, params),
    queryFn: () => employeeApi.overview(id, params),
    enabled: Boolean(id),
  });
}

export function useEmployeeAttendance(id: string, params?: EmployeeHistoryParams) {
  return useQuery({
    queryKey: employeeKeys.attendance(id, params),
    queryFn: () => employeeApi.attendance(id, params),
    enabled: Boolean(id),
  });
}

export function useEmployeeShifts(id: string, params?: EmployeeHistoryParams) {
  return useQuery({
    queryKey: employeeKeys.shifts(id, params),
    queryFn: () => employeeApi.shifts(id, params),
    enabled: Boolean(id),
  });
}

export function useEmployeeBreaks(id: string, params?: EmployeeHistoryParams) {
  return useQuery({
    queryKey: employeeKeys.breaks(id, params),
    queryFn: () => employeeApi.breaks(id, params),
    enabled: Boolean(id),
  });
}

export function useEmployeeProductivity(id: string, params?: EmployeeHistoryParams) {
  return useQuery({
    queryKey: employeeKeys.productivity(id, params),
    queryFn: () => employeeApi.productivity(id, params),
    enabled: Boolean(id),
  });
}

export function useEmployeeActivity(id: string) {
  return useQuery({
    queryKey: employeeKeys.activity(id),
    queryFn: () => employeeApi.activity(id),
    enabled: Boolean(id),
  });
}

function useEmployeeMutation() {
  const client = useQueryClient();
  const invalidate = () => {
    void client.invalidateQueries({ queryKey: employeeKeys.all });
    void client.invalidateQueries({ queryKey: ["employees"] });
  };
  return invalidate;
}

export function useUpdateEmployee(id: string) {
  const invalidate = useEmployeeMutation();
  return useMutation({
    mutationFn: (payload: Parameters<typeof employeeApi.update>[1]) =>
      employeeApi.update(id, payload),
    onSuccess: () => {
      toast.success("Xodim ma’lumotlari saqlandi");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useChangeStatus(id: string) {
  const invalidate = useEmployeeMutation();
  return useMutation({
    mutationFn: ({ status, reason }: { status: string; reason: string }) =>
      employeeApi.status(id, status, reason),
    onSuccess: () => {
      toast.success("Ish holati o‘zgartirildi");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useCreateEmployee() {
  const invalidate = useEmployeeMutation();
  return useMutation({
    mutationFn: (payload: EmployeeCreatePayload) => employeeApi.create(payload),
    onSuccess: (_data, variables) => {
      toast.success(
        variables.role === "MANAGER"
          ? "Menejer muvaffaqiyatli qo‘shildi"
          : "Xodim muvaffaqiyatli qo‘shildi",
      );
      invalidate();
    },
    onError: (error: unknown) => toast.error(errorMessage(error)),
  });
}

export function useUploadAvatar(id: string) {
  const client = useQueryClient();
  const invalidate = useEmployeeMutation();
  return useMutation({
    mutationFn: (image: string) => employeeApi.uploadAvatar(id, image),
    onSuccess: () => {
      toast.success("Xodim rasmi saqlandi");
      invalidate();
      void client.invalidateQueries({ queryKey: ["employees", "profile", id] });
    },
    onError: (error: unknown) => toast.error(errorMessage(error)),
  });
}

export function useChangeRole(id?: string) {
  const invalidate = useEmployeeMutation();
  return useMutation({
    // Bound-id callers pass just the role; onboarding passes { id, role } because
    // the new user's id only exists after the create mutation resolves.
    mutationFn: (input: string | { id: string; role: string }) => {
      const target = typeof input === "string" ? { id: id ?? "", role: input } : input;
      return employeeApi.role(target.id, target.role);
    },
    onSuccess: () => {
      toast.success("Rol o‘zgartirildi");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useInviteEmployee() {
  const invalidate = useEmployeeMutation();
  return useMutation({
    mutationFn: ({ id, branchId }: { id: string; branchId?: string }) =>
      employeeApi.invitation(id, branchId ? { branch_id: branchId } : undefined),
    onSuccess: () => {
      toast.success("Taklif yaratildi");
      invalidate();
    },
    onError: (error: unknown) => toast.error(errorMessage(error)),
  });
}

export function useResetEmployeePassword() {
  const invalidate = useEmployeeMutation();
  return useMutation({
    mutationFn: (id: string) => employeeApi.resetPassword(id),
    onSuccess: () => {
      invalidate();
    },
    onError: (error: unknown) => toast.error(errorMessage(error)),
  });
}
