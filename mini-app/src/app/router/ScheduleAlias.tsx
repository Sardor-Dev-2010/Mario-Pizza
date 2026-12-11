/**Legacy `/schedules` alias: the route always rendered the same page as `/shifts`.*/

import { Navigate } from "react-router-dom";

export function ScheduleAlias({ panel }: { panel: "owner" | "manager" }) {
  return <Navigate to={`/${panel}/shifts`} replace />;
}
