/**URL-synced analytics filter hook.*/

import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";

import { monthBounds, todayIso } from "@/utils/format";

import type { AnalyticsParams } from "../types";

export function useAnalyticsFilters(): [
  AnalyticsParams,
  (patch: Partial<AnalyticsParams>) => void,
] {
  const [params, setParams] = useSearchParams();
  const bounds = monthBounds();
  const current: AnalyticsParams = {
    date_from: params.get("date_from") ?? bounds.from,
    date_to: params.get("date_to") ?? todayIso(),
    branch_id: params.get("branch_id") ?? undefined,
  };

  useEffect(() => {
    const missing = !params.get("date_from") || !params.get("date_to");
    if (!missing) return;
    // Copy existing params: replacing the URL used to drop branch_id.
    const next = new URLSearchParams(params);
    if (!next.get("date_from")) next.set("date_from", bounds.from);
    if (!next.get("date_to")) next.set("date_to", todayIso());
    setParams(next, { replace: true });
  }, [params, setParams, bounds.from]);

  const update = (patch: Partial<AnalyticsParams>) => {
    const next = { ...current, ...patch };
    setParams({
      date_from: next.date_from ?? "",
      date_to: next.date_to ?? "",
      ...(next.branch_id ? { branch_id: next.branch_id } : {}),
    });
  };
  return [current, update];
}
