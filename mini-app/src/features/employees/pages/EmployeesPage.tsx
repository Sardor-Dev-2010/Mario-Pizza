/**Employee directory page with server-side search, filters, sorting and pagination.*/

import { UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { PageHeader } from "@/components/data-display";
import { asRows, useDebounced } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { useEmployeeDirectory } from "../hooks/employee.queries";
import { EmployeeFilters } from "../components/EmployeeFilters";
import { EmployeeOnboardingDialog } from "../components/EmployeeOnboardingDialog";
import { EmployeeTable } from "../components/EmployeeTable";
import type { EmployeeDirectoryParams } from "../types";

export function EmployeesPage({ initialRole }: { initialRole?: string } = {}) {
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [searchParams] = useSearchParams();
  const urlSearch = searchParams.get("search")?.trim() ?? "";
  const [params, setParams] = useState<EmployeeDirectoryParams>({
    page: 1,
    page_size: 20,
    ordering: "full_name",
    role: initialRole,
    search: urlSearch || undefined,
  });

  useEffect(() => {
    if (urlSearch) setParams((previous) => ({ ...previous, search: urlSearch, page: 1 }));
  }, [urlSearch]);
  const debouncedSearch = useDebounced(params.search ?? "", 300);
  const queryParams = { ...params, search: debouncedSearch || undefined };
  const directory = useEmployeeDirectory(queryParams);
  const branches = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
  });

  const rows = directory.data?.results ?? [];
  const count = directory.data?.count ?? 0;
  const isFetching = directory.isFetching && !directory.isPending;

  return (
    <section className="space-y-5">
      <PageHeader
        title="Xodimlar"
        description="Ism, ID, filial, rol va ish holati bo‘yicha qidirish va filtrlash."
      />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Xodimlar ro‘yxati</CardTitle>
            <Button onClick={() => setOnboardingOpen(true)} type="button">
              Xodim qo‘shish
            </Button>
          </div>
          {isFetching && (
            <span className="text-caption text-ink-600" role="status">
              Yangilanmoqda…
            </span>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <EmployeeFilters
            params={params}
            onChange={setParams}
            branches={asRows(branches.data).map((branch) => ({ id: branch.id, name: branch.name }))}
          />
          {directory.isPending && <LoadingState label="Xodimlar yuklanmoqda…" />}
          {directory.isError && (
            <ErrorState error={directory.error} onRetry={() => void directory.refetch()} />
          )}
          {!directory.isPending && !directory.isError && !rows.length && (
            <EmptyState
              bare
              title="Xodim topilmadi"
              description="Qidiruv yoki filterni o‘zgartirib ko‘ring."
              icon={<UserRound size={32} strokeWidth={1.75} />}
              action={
                <Button
                  variant="secondary"
                  onClick={() =>
                    setParams({ page: 1, page_size: 20, ordering: "full_name", role: initialRole })
                  }
                >
                  Filtrlarni tozalash
                </Button>
              }
            />
          )}
          {rows.length > 0 && (
            <EmployeeTable
              rows={rows}
              page={params.page ?? 1}
              count={count}
              pageSize={params.page_size ?? 20}
              onPageChange={(page) => setParams((previous) => ({ ...previous, page }))}
            />
          )}
        </CardContent>
      </Card>
      <EmployeeOnboardingDialog
        open={onboardingOpen}
        onClose={() => setOnboardingOpen(false)}
        branches={asRows(branches.data).map((branch) => ({ id: branch.id, name: branch.name }))}
      />
    </section>
  );
}
