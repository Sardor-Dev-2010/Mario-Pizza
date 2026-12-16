/**Employee directory page with server-side search, filters, sorting and pagination.*/

import { RefreshCw, UserPlus, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/ui/feedback";
import { Tooltip } from "@/components/ui/tooltip";
import { asRows, useDebounced } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { useEmployeeDirectory } from "../hooks/employee.queries";
import { EmployeeFilters } from "../components/EmployeeFilters";
import { EmployeeOnboardingDialog } from "../components/EmployeeOnboardingDialog";
import { EmployeeTable } from "../components/EmployeeTable";
import type { EmployeeDirectoryParams } from "../types";

export function EmployeesPage({
  initialRole,
  createRole = "EMPLOYEE",
}: { initialRole?: string; createRole?: "EMPLOYEE" | "MANAGER" } = {}) {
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
  const branchOptions = asRows(branches.data).map((branch) => ({
    id: branch.id,
    name: branch.name,
  }));

  return (
    <Page>
      <PageHeader
        title={createRole === "MANAGER" ? "Menejerlar" : "Xodimlar"}
        description="Ism, ID, filial, rol va ish holati bo‘yicha qidirish va filtrlash."
        actions={
          <Button onClick={() => setOnboardingOpen(true)} type="button">
            <UserPlus size={18} aria-hidden="true" />{" "}
            {createRole === "MANAGER" ? "Menejer qo‘shish" : "Xodim qo‘shish"}
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>Xodimlar ro‘yxati</CardTitle>
            <span className="rounded-pill bg-mist px-2.5 py-0.5 text-caption font-semibold tabular-nums text-ink-600">
              {count} ta
            </span>
          </div>
          <div className="flex items-center gap-2">
            {isFetching && (
              <span className="text-caption text-ink-600" role="status">
                Yangilanmoqda…
              </span>
            )}
            <Tooltip content="Ro‘yxatni yangilash">
              <Button
                variant="ghost"
                size="icon"
                type="button"
                aria-label="Ro‘yxatni yangilash"
                onClick={() => void directory.refetch()}
              >
                <RefreshCw size={18} aria-hidden="true" />
              </Button>
            </Tooltip>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <EmployeeFilters params={params} onChange={setParams} branches={branchOptions} />
          {directory.isPending && <TableSkeleton rows={6} columns={6} />}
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
        branches={branchOptions}
        role={createRole}
      />
    </Page>
  );
}
