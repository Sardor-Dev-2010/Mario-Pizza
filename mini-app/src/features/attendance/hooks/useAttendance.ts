/**Attendance queries and mutations with targeted invalidation.*/

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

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
  return useQuery({
    queryKey: attendanceKeys.summary,
    queryFn: attendanceApi.summary,
    refetchInterval: 60_000,
  });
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
    onSuccess: () => {
      toast.success("Kelgan vaqtingiz yuborildi. Tasdiqlash kutilmoqda.");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useCheckOut() {
  const { invalidate } = useAttendanceMutations();
  return useMutation({
    mutationFn: (data: CheckOutRequest) => attendanceApi.checkOut(data),
    onSuccess: () => {
      toast.success("Ketgan vaqtingiz yuborildi. Tasdiqlash kutilmoqda.");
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
    }: {
      id: string;
      decision: "APPROVED" | "REJECTED" | "REVIEW";
      note: string;
    }) => attendanceApi.approve(id, decision, note),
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
