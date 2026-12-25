/**Attendance queries and mutations with targeted invalidation.*/

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import {
  attendanceApi,
  type CheckInRequest,
  type CheckOutRequest,
} from "@/services/api/attendance";
import { toast } from "@/stores/ui";
import { errorMessage } from "@/services/api/client";
import type { ApiListParams, AttendanceSummary } from "@/types/api";

export const attendanceKeys = {
  summary: ["attendance", "summary"] as const,
  records: (params?: ApiListParams) => ["attendance", "records", params] as const,
  record: (id: string) => ["attendance", "record", id] as const,
  pending: ["attendance", "pending"] as const,
};

/**
 * Branch used by the check-in/out panel.
 *
 * An active session owns its branch (check-out and retries must stay on it).
 * For a fresh check-in the employee's selected branch wins over the summary
 * fallback, which is just the first membership branch.
 */
export function resolveAttendanceBranch(
  summary: AttendanceSummary | undefined,
  activeBranchId: string | null,
): string | null {
  if (!summary) return activeBranchId;
  const hasActiveSession =
    Boolean(summary.record_id) && ["PENDING", "OPEN", "REVIEW"].includes(summary.status);
  if (hasActiveSession) return summary.branch_id ?? activeBranchId;
  return activeBranchId ?? summary.branch_id ?? null;
}

export function useAttendanceSummary() {
  const query = useQuery({
    queryKey: attendanceKeys.summary,
    queryFn: attendanceApi.summary,
    refetchInterval: 15_000,
    // Telegram WebView pauses timers in the background. Refresh as soon as the
    // employee returns to the app or the tab becomes visible again, so a
    // manager's approval never looks stuck on "Tasdiqlash kutilmoqda".
    refetchOnWindowFocus: true,
    refetchIntervalInBackground: false,
  });
  const refetch = query.refetch;
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void refetch();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refetch]);
  return query;
}

export function useAttendanceRecords(params?: ApiListParams) {
  return useQuery({
    queryKey: attendanceKeys.records(params),
    queryFn: () => attendanceApi.records(params),
  });
}

export function useAttendanceRecord(id: string | null) {
  return useQuery({
    queryKey: attendanceKeys.record(id ?? "none"),
    queryFn: () => attendanceApi.record(id!),
    enabled: Boolean(id),
  });
}

export function usePendingEvents() {
  return useQuery({
    queryKey: attendanceKeys.pending,
    queryFn: attendanceApi.pendingEvents,
    refetchInterval: 60_000,
  });
}

function useAttendanceMutations() {
  const client = useQueryClient();
  const invalidate = () => {
    void client.invalidateQueries({ queryKey: ["attendance"] });
    void client.invalidateQueries({ queryKey: ["reports"] });
    void client.invalidateQueries({ queryKey: ["shifts"] });
  };
  return { client, invalidate };
}

export function useCheckIn() {
  const { invalidate } = useAttendanceMutations();
  return useMutation({
    mutationFn: (data: CheckInRequest) => attendanceApi.checkIn(data),
    onSuccess: (res) => {
      toast.success(
        res.event.status === "APPROVED"
          ? "Kelgan vaqtingiz qayd etildi. Ish boshlandi."
          : "Kelgan vaqtingiz yuborildi. Tasdiqlash kutilmoqda.",
      );
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useCheckOut() {
  const { invalidate } = useAttendanceMutations();
  return useMutation({
    mutationFn: (data: CheckOutRequest) => attendanceApi.checkOut(data),
    onSuccess: (res) => {
      toast.success(
        res.event.status === "APPROVED"
          ? "Ketgan vaqtingiz qayd etildi. Ish yakunlandi."
          : "Ketgan vaqtingiz yuborildi. Tasdiqlash kutilmoqda.",
      );
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useDecision() {
  const { invalidate } = useAttendanceMutations();
  return useMutation({
    mutationFn: ({
      id,
      decision,
      note,
      excusedMinutes,
      excuseReason,
    }: {
      id: string;
      decision: "APPROVED" | "REJECTED" | "REVIEW";
      note: string;
      excusedMinutes?: number | null;
      excuseReason?: string;
    }) => attendanceApi.approve(id, decision, note, excusedMinutes, excuseReason),
    onSuccess: (_data, variables) => {
      toast.success(
        variables.decision === "APPROVED"
          ? "Tasdiqlandi"
          : variables.decision === "REJECTED"
            ? "Rad etildi"
            : "Tekshiruvga yuborildi",
      );
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export const excuseKeys = {
  all: ["attendance", "excuse-requests"] as const,
  list: (params?: ApiListParams) => ["attendance", "excuse-requests", params] as const,
};

export function useExcuseRequests(params?: ApiListParams) {
  return useQuery({
    queryKey: excuseKeys.list(params),
    queryFn: () => attendanceApi.excuseRequests(params),
    refetchInterval: 60_000,
  });
}

export function useCreateExcuse() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: attendanceApi.createExcuseRequest,
    onSuccess: () => {
      toast.success("Ruxsat so‘rovi yuborildi. Menejer ko‘rib chiqadi.");
      void client.invalidateQueries({ queryKey: excuseKeys.all });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useCancelExcuse() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => attendanceApi.cancelExcuseRequest(id),
    onSuccess: () => {
      toast.success("So‘rov bekor qilindi");
      void client.invalidateQueries({ queryKey: excuseKeys.all });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useReviewExcuse() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      decision,
      note,
    }: {
      id: string;
      decision: "APPROVED" | "REJECTED";
      note: string;
    }) => attendanceApi.reviewExcuseRequest(id, decision, note),
    onSuccess: (_data, variables) => {
      toast.success(variables.decision === "APPROVED" ? "Ruxsat tasdiqlandi" : "So‘rov rad etildi");
      void client.invalidateQueries({ queryKey: excuseKeys.all });
      void client.invalidateQueries({ queryKey: ["attendance"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useBreakActions() {
  const { invalidate } = useAttendanceMutations();
  const start = useMutation({
    mutationFn: ({ id, isPaid, notes }: { id: string; isPaid: boolean; notes: string }) =>
      attendanceApi.startBreak(id, isPaid, notes),
    onSuccess: () => {
      toast.success("Tanaffus boshlandi");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const end = useMutation({
    mutationFn: ({ id, at }: { id: string; at: string }) => attendanceApi.endBreak(id, at),
    onSuccess: () => {
      toast.success("Tanaffus tugatildi");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  return { start, end };
}
