/**Compensation dashboard: real backend aggregates and policy state.*/

import { useQuery } from "@tanstack/react-query";
import { Wallet } from "lucide-react";

import { PageHeader } from "@/components/data-display";
import { Page, PageSection } from "@/components/layout/page";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { asRows } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";
import { isOwnerRole } from "@/types/api";

import { PolicyCard, SummaryCards } from "../components/CompensationComponents";
import { PenaltyRulesCard } from "../components/PenaltyRulesCard";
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
  const branchName = asRows(branches.data).find((branch) => branch.id === activeBranch)?.name;

  return (
    <Page>
      <PageHeader
        title="Maosh va kompensatsiya"
        description="Maosh, bonus va jarimalar qanday hisoblanganini ko‘ring."
      />
      <PageSection
        title="Umumiy ko‘rsatkichlar"
        description={
          branchName
            ? `${branchName} filiali bo‘yicha maosh jamlanmasi.`
            : "Barcha filiallar bo‘yicha maosh jamlanmasi."
        }
      >
        {report.isLoading && <LoadingState label="Moliyaviy ko‘rsatkichlar yuklanmoqda…" />}
        {report.isError && (
          <ErrorState error={report.error} onRetry={() => void report.refetch()} />
        )}
        {report.data && <SummaryCards report={report.data} />}
      </PageSection>
      {activeBranch ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <PolicyCard policy={policy.data} branchId={activeBranch} canEdit={isOwnerRole(role)} />
          <PenaltyRulesCard branchId={activeBranch} canEdit={isOwnerRole(role)} />
        </div>
      ) : (
        <EmptyState
          bare
          title="Filial tanlanmagan"
          description="Moliyaviy siyosatni ko‘rish uchun yuqoridan filial tanlang."
          icon={<Wallet size={32} strokeWidth={1.75} aria-hidden="true" />}
        />
      )}
    </Page>
  );
}
