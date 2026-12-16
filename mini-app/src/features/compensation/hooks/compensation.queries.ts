/**TanStack Query hooks for Compensation Management.*/

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { errorMessage } from "@/services/api/client";
import { toast } from "@/stores/ui";

import { compensationApi } from "../api/compensation.api";

export const compensationKeys = {
  all: ["compensation"] as const,
  policy: (branchId?: string) => ["compensation", "policy", branchId] as const,
  salaries: (params?: Record<string, string | number | boolean | undefined>) =>
    ["compensation", "salaries", params] as const,
  adjustments: (params?: Record<string, string | number | boolean | undefined>) =>
    ["compensation", "adjustments", params] as const,
  periods: (params?: Record<string, string | number | boolean | undefined>) =>
    ["compensation", "periods", params] as const,
  records: (params?: Record<string, string | number | boolean | undefined>) =>
    ["compensation", "records", params] as const,
  report: (name: string, params?: Record<string, string | number | boolean | undefined>) =>
    ["compensation", "report", name, params] as const,
  mySummary: (id: string) => ["compensation", "my-summary", id] as const,
  myHistory: (id: string) => ["compensation", "my-history", id] as const,
};

export function useCompensationPolicy(branchId?: string) {
  return useQuery({
    queryKey: compensationKeys.policy(branchId),
    queryFn: () => compensationApi.policy(branchId),
    enabled: Boolean(branchId),
  });
}

export function useSalaries(params?: Record<string, string | number | boolean | undefined>) {
  return useQuery({
    queryKey: compensationKeys.salaries(params),
    queryFn: () => compensationApi.salaries(params),
  });
}

export function useAdjustments(
  params?: Record<string, string | number | boolean | undefined> | "penalties",
) {
  return useQuery({
    queryKey:
      params === "penalties"
        ? ["compensation", "adjustments", "penalties"]
        : compensationKeys.adjustments(params),
    queryFn: () =>
      params === "penalties" ? compensationApi.penalties() : compensationApi.adjustments(params),
  });
}

export function usePayrollPeriods(params?: Record<string, string | number | boolean | undefined>) {
  return useQuery({
    queryKey: compensationKeys.periods(params),
    queryFn: () => compensationApi.periods(params),
  });
}

export function usePayrollRecords(params?: Record<string, string | number | boolean | undefined>) {
  return useQuery({
    queryKey: compensationKeys.records(params),
    queryFn: () => compensationApi.records(params),
  });
}

export function useCompensationReport(
  name: string,
  params?: Record<string, string | number | boolean | undefined>,
) {
  return useQuery({
    queryKey: compensationKeys.report(name, params),
    queryFn: () => compensationApi.report(name, params),
  });
}

export function useMyCompensationSummary(employeeId: string) {
  return useQuery({
    queryKey: compensationKeys.mySummary(employeeId),
    queryFn: () => compensationApi.employeeSummary(employeeId),
    enabled: Boolean(employeeId),
  });
}

export function useMyCompensationHistory(employeeId: string) {
  return useQuery({
    queryKey: compensationKeys.myHistory(employeeId),
    queryFn: () => compensationApi.employeeHistory(employeeId),
    enabled: Boolean(employeeId),
  });
}

function useCompensationMutation() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: compensationKeys.all });
    void client.invalidateQueries({ queryKey: ["finance"] });
  };
}

export function useCreateSalary() {
  const invalidate = useCompensationMutation();
  return useMutation({
    mutationFn: compensationApi.createSalary,
    onSuccess: () => {
      toast.success("Maosh shartnomasi yaratildi");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useActivateSalary() {
  const invalidate = useCompensationMutation();
  return useMutation({
    mutationFn: compensationApi.activateSalary,
    onSuccess: () => {
      toast.success("Maosh shartnomasi faollashtirildi");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useCreateAdjustment() {
  const invalidate = useCompensationMutation();
  return useMutation({
    mutationFn: compensationApi.createAdjustment,
    onSuccess: () => {
      toast.success("Tuzatish yaratildi");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useAdjustmentAction() {
  const invalidate = useCompensationMutation();
  return useMutation({
    mutationFn: ({ id, action, payload }: { id: string; action: string; payload?: object }) =>
      compensationApi.adjustmentAction(id, action, payload),
    onSuccess: (_data, variables) => {
      toast.success(
        variables.action === "approve"
          ? "Tasdiqlandi"
          : variables.action === "reject"
            ? "Rad etildi"
            : variables.action === "reverse"
              ? "Qaytarish yozuvi yaratildi"
              : "Yuborildi",
      );
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useCreatePeriod() {
  const invalidate = useCompensationMutation();
  return useMutation({
    mutationFn: compensationApi.createPeriod,
    onSuccess: () => {
      toast.success("Maosh davri yaratildi");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function usePeriodAction() {
  const invalidate = useCompensationMutation();
  return useMutation({
    mutationFn: ({ id, action, payload }: { id: string; action: string; payload?: object }) =>
      compensationApi.periodAction(id, action, payload),
    onSuccess: (_data, variables) => {
      toast.success(
        variables.action === "calculate"
          ? "Maosh hisoblandi"
          : variables.action === "approve"
            ? "Tasdiqlandi"
            : variables.action === "close"
              ? "Davr yopildi"
              : variables.action === "reopen"
                ? "Davr qayta ochildi"
                : "Yuborildi",
      );
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useUpdatePolicy() {
  const invalidate = useCompensationMutation();
  return useMutation({
    mutationFn: ({
      branchId,
      payload,
    }: {
      branchId: string;
      payload: Parameters<typeof compensationApi.updatePolicy>[1];
    }) => compensationApi.updatePolicy(branchId, payload),
    onSuccess: () => {
      toast.success("Moliyaviy siyosat saqlandi");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
