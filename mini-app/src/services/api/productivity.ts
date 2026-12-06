/**Productivity API service.*/

import type {
  ApiListParams,
  Paginated,
  ProductivityMetric,
  ProductivityResult,
  ProductivitySnapshot,
} from "@/types/api";

import { api } from "./client";
import { endpoints } from "./endpoints";

export const productivityApi = {
  metrics: (params?: ApiListParams) =>
    api.get<ProductivityMetric[]>(endpoints.productivity.metrics, { params }),
  results: (params?: ApiListParams) =>
    api.get<Paginated<ProductivityResult> | ProductivityResult[]>(endpoints.productivity.results, {
      params,
    }),
  snapshots: (params?: ApiListParams) =>
    api.get<Paginated<ProductivitySnapshot> | ProductivitySnapshot[]>(
      endpoints.productivity.snapshots,
      { params },
    ),
};
