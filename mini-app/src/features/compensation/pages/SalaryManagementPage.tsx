import { isManagerRole } from "@/types/api";
/**Salary management: effective-dated agreements, search, activation and policy.*/

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { Input, Label } from "@/components/ui/input";
import { asRows, useDebounced } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { employeesApi } from "@/services/api/employees";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";

import { SalaryForm, SalaryTable } from "../components/CompensationComponents";
import { CompensationTabs } from "../components/CompensationTabs";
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
    <section className="space-y-5">
      <CompensationTabs />
      <PageHeader
        title="Maosh shartnomali"
        description="Har bir shartnoma o‘zining kuchga kirish sanasiga ega. Tarixiy qiymatlar o‘zgartirilmaydi."
        actions={
          isManagerRole(role) ? (
            <Button onClick={() => setCreating(true)}>Yangi shartnoma</Button>
          ) : undefined
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>Shartnomalar</CardTitle>
          <div>
            <Label htmlFor="salary-search">Qidirish</Label>
            <Input
              id="salary-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Xodim ismi"
              className="w-56"
            />
          </div>
        </CardHeader>
        <CardContent>
          {salaries.isLoading && <LoadingState />}
          {salaries.isError && (
            <ErrorState error={salaries.error} onRetry={() => void salaries.refetch()} />
          )}
          {salaries.data && <SalaryTable rows={salaries.data.results} />}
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
    </section>
  );
}
