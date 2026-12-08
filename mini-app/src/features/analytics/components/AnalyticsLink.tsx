/**Discoverability link from each Phase 22 module page to its analytics view.*/

import { ChartNoAxesCombined } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/auth";
import { isOwnerRole } from "@/types/api";

export function AnalyticsLink({ module }: { module: "departments" | "day-offs" | "advances" }) {
  const role = useAuthStore((s) => s.user?.role);
  const panel = isOwnerRole(role) ? "owner" : role === "MANAGER" ? "manager" : "employee";
  return (
    <Link to={`/${panel}/analytics/${module}`}>
      <Button type="button" variant="secondary">
        <ChartNoAxesCombined size={18} /> Analitika
      </Button>
    </Link>
  );
}
