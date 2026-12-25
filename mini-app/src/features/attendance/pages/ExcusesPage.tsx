/**Employee permission requests: ask a manager to excuse lateness or absence. */

import { PageHeader } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { useBranchStore } from "@/stores/branch";

import { ExcuseRequestCard } from "../components/ExcuseRequestCard";

export function ExcusesPage() {
  const branchId = useBranchStore((s) => s.activeBranchId);
  return (
    <Page>
      <PageHeader
        title="Ruxsat so‘rash"
        description="Kechikish yoki kelmaslik uchun menejerdan ruxsat so‘rang. Tasdiqlansa, shu daqiqalar uchun jarima yozilmaydi."
      />
      <ExcuseRequestCard branchId={branchId} />
    </Page>
  );
}
