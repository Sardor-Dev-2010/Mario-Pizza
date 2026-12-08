/**TanStack Query hooks for analytics. URL-synced filters are owned by pages.*/

import { useQuery } from "@tanstack/react-query";

import { analyticsApi } from "../api/analytics.api";
import type { AnalyticsParams } from "../types";

export const analyticsKeys = {
  all: ["analytics"] as const,
  overview: (p?: AnalyticsParams) => ["analytics", "overview", p] as const,
  workforce: (p?: AnalyticsParams) => ["analytics", "workforce", p] as const,
  attendance: (p?: AnalyticsParams) => ["analytics", "attendance", p] as const,
  productivity: (p?: AnalyticsParams) => ["analytics", "productivity", p] as const,
  tasks: (p?: AnalyticsParams) => ["analytics", "tasks", p] as const,
  compensation: (p?: AnalyticsParams) => ["analytics", "compensation", p] as const,
  branches: (p?: AnalyticsParams) => ["analytics", "branches", p] as const,
  employee: (id: string, p?: AnalyticsParams) => ["analytics", "employee", id, p] as const,
  trends: (p?: AnalyticsParams) => ["analytics", "trends", p] as const,
  departments: (p?: AnalyticsParams) => ["analytics", "departments", p] as const,
  dayOffs: (p?: AnalyticsParams) => ["analytics", "day-offs", p] as const,
  advances: (p?: AnalyticsParams) => ["analytics", "advances", p] as const,
};

export function useAnalyticsOverview(p?: AnalyticsParams) {
  return useQuery({ queryKey: analyticsKeys.overview(p), queryFn: () => analyticsApi.overview(p) });
}
export function useWorkforceAnalytics(p?: AnalyticsParams) {
  return useQuery({
    queryKey: analyticsKeys.workforce(p),
    queryFn: () => analyticsApi.workforce(p),
  });
}
export function useAttendanceAnalytics(p?: AnalyticsParams) {
  return useQuery({
    queryKey: analyticsKeys.attendance(p),
    queryFn: () => analyticsApi.attendance(p),
  });
}
export function useProductivityAnalytics(p?: AnalyticsParams) {
  return useQuery({
    queryKey: analyticsKeys.productivity(p),
    queryFn: () => analyticsApi.productivity(p),
  });
}
export function useTaskAnalytics(p?: AnalyticsParams) {
  return useQuery({ queryKey: analyticsKeys.tasks(p), queryFn: () => analyticsApi.tasks(p) });
}
export function useCompensationAnalytics(p?: AnalyticsParams) {
  return useQuery({
    queryKey: analyticsKeys.compensation(p),
    queryFn: () => analyticsApi.compensation(p),
  });
}
export function useBranchComparison(p?: AnalyticsParams) {
  return useQuery({ queryKey: analyticsKeys.branches(p), queryFn: () => analyticsApi.branches(p) });
}
export function useEmployeeAnalytics(id: string, p?: AnalyticsParams) {
  return useQuery({
    queryKey: analyticsKeys.employee(id, p),
    queryFn: () => analyticsApi.employee(id, p),
    enabled: Boolean(id),
  });
}
export function useTrends(p?: AnalyticsParams) {
  return useQuery({ queryKey: analyticsKeys.trends(p), queryFn: () => analyticsApi.trends(p) });
}

export function useDepartmentsAnalytics(p?: AnalyticsParams) {
  return useQuery({
    queryKey: analyticsKeys.departments(p),
    queryFn: () => analyticsApi.departments(p),
  });
}
export function useDayOffsAnalytics(p?: AnalyticsParams) {
  return useQuery({
    queryKey: analyticsKeys.dayOffs(p),
    queryFn: () => analyticsApi.dayOffs(p),
  });
}
export function useAdvancesAnalytics(p?: AnalyticsParams) {
  return useQuery({
    queryKey: analyticsKeys.advances(p),
    queryFn: () => analyticsApi.advances(p),
  });
}
