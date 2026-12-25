import { isManagerRole } from "@/types/api";
/**Salary management: effective-dated agreements, search, activation and policy.*/

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileSignature, Plus, Search } from "lucide-react";

import { PageHeader } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/feedback";
import { Input, Label } from "@/components/ui/input";
import { asRows, useDebounced } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { employeesApi } from "@/services/api/employees";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";

import { SalaryForm, SalaryTable } from "../components/CompensationComponents";
import { useSalaries } from "../hooks/compensation.queries";

export function SalaryManagementPage() {
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const debounced = useDebounced(search);
  const activeBranch = useBranchStore((s) => s.activeBranchId);
  const role = useAuthStore((s) => s.user?.role);
  const salaries = useSalaries({
    search: debounced || undefined,
    branch_id: activeBranch ?? undefined,
  });
  const employees = useQuery({
    queryKey: ["employees", "list"],
    queryFn: () => employeesApi.list({ page_size: 100 }),
  });
  const branches = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
  });

  return (
    <Page>
      <PageHeader
        title="Maosh shartnomalari"
        description="Har bir shartnoma o‘zining kuchga kirish sanasiga ega. Tarixiy qiymatlar o‘zgartirilmaydi."
        actions={
          isManagerRole(role) ? (
            <Button onClick={() => setCreating(true)}>
              <Plus size={18} aria-hidden="true" /> Yangi shartnoma
            </Button>
          ) : undefined
        }
      />
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <FileSignature size={18} aria-hidden="true" className="text-ink-600" />
            <CardTitle>Shartnomalar</CardTitle>
          </div>
          {salaries.data && (
            <span className="text-caption tabular-nums text-ink-600">
              {salaries.data.count} ta shartnoma
            </span>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="max-w-sm">
            <Label htmlFor="salary-search">Qidirish</Label>
            <div className="relative">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"
              />
              <Input
                id="salary-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Xodim ismi…"
                className="pl-9"
              />
            </div>
          </div>
          {salaries.isError && (
            <ErrorState error={salaries.error} onRetry={() => void salaries.refetch()} />
          )}
          {!salaries.isError && (
            <SalaryTable rows={salaries.data?.results ?? []} loading={salaries.isLoading} />
          )}
        </CardContent>
      </Card>
      <SalaryForm
        open={creating}
        onClose={() => setCreating(false)}
        employees={asRows(employees.data).map((item) => ({
          id: item.id,
          full_name: item.full_name,
        }))}
        branches={asRows(branches.data).map((branch) => ({ id: branch.id, name: branch.name }))}
      />
    </Page>
  );
}
