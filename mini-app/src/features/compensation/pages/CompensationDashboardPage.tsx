/**Compensation dashboard: real backend aggregates and policy state.*/

import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { asRows } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";
import { isOwnerRole } from "@/types/api";

import { PolicyCard, SummaryCards } from "../components/CompensationComponents";
import { CompensationTabs } from "../components/CompensationTabs";
import { useCompensationPolicy, useCompensationReport } from "../hooks/compensation.queries";

export function CompensationDashboardPage() {
  const activeBranch = useBranchStore((s) => s.activeBranchId);
  const role = useAuthStore((s) => s.user?.role);
  const branches = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
  });
  const report = useCompensationReport(
    "summary",
    activeBranch ? { branch_id: activeBranch } : undefined,
  );
  const policy = useCompensationPolicy(activeBranch ?? asRows(branches.data)[0]?.id);

  return (
    <section className="space-y-5">
      <CompensationTabs />
      <PageHeader
        title="Maosh va kompensatsiya"
        description="Maosh, mukofot va chegirmalar bo‘yicha moliyaviy ko‘rsatkichlar."
      />
      {report.isLoading && <LoadingState />}
      {report.isError && <ErrorState error={report.error} onRetry={() => void report.refetch()} />}
      {report.data && <SummaryCards report={report.data} />}
      {activeBranch && (
        <PolicyCard policy={policy.data} branchId={activeBranch} canEdit={isOwnerRole(role)} />
      )}
    </section>
  );
}
