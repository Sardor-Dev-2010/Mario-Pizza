/**Analytics API client (read-only).*/

import { api } from "@/services/api/client";
import { endpoints } from "@/services/api/endpoints";

import type {
  AnalyticsParams,
  AttendanceAnalytics,
  BranchComparisonRow,
  CompensationAnalytics,
  EmployeeAnalytics,
  Overview,
  ProductivityAnalytics,
  TaskAnalytics,
  TrendRow,
  Workforce,
} from "../types";

export const analyticsApi = {
  overview: (params?: AnalyticsParams) =>
    api.get<Overview>(endpoints.analytics.overview, { params }),
  workforce: (params?: AnalyticsParams) =>
    api.get<Workforce>(endpoints.analytics.workforce, { params }),
  attendance: (params?: AnalyticsParams) =>
    api.get<AttendanceAnalytics>(endpoints.analytics.attendance, { params }),
  productivity: (params?: AnalyticsParams) =>
    api.get<ProductivityAnalytics>(endpoints.analytics.productivity, { params }),
  tasks: (params?: AnalyticsParams) =>
    api.get<TaskAnalytics>(endpoints.analytics.tasks, { params }),
  compensation: (params?: AnalyticsParams) =>
    api.get<CompensationAnalytics>(endpoints.analytics.compensation, { params }),
  branches: (params?: AnalyticsParams) =>
    api.get<BranchComparisonRow[]>(endpoints.analytics.branches, { params }),
  employee: (id: string, params?: AnalyticsParams) =>
    api.get<EmployeeAnalytics>(endpoints.analytics.employee(id), { params }),
  trends: (params?: AnalyticsParams) => api.get<TrendRow[]>(endpoints.analytics.trends, { params }),
};
