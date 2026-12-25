/**Discoverability link from each Phase 22 module page to its analytics view.*/

import { ChartNoAxesCombined } from "lucide-react";
import { Link } from "react-router-dom";

import { buttonVariants } from "@/components/ui/button-variants";
import { useAuthStore } from "@/stores/auth";
import { cn } from "@/utils/cn";
import { isOwnerRole } from "@/types/api";

export function AnalyticsLink({ module }: { module: "departments" | "day-offs" | "advances" }) {
  const role = useAuthStore((s) => s.user?.role);
  const panel = isOwnerRole(role) ? "owner" : role === "MANAGER" ? "manager" : "employee";
  return (
    <Link
      to={`/${panel}/analytics/${module}`}
      className={cn(buttonVariants({ variant: "secondary" }))}
    >
      <ChartNoAxesCombined size={18} aria-hidden="true" /> Analitika
    </Link>
  );
}
