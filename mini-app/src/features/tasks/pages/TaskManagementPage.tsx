import { panelForRole } from "@/app/guards/panel";
import { isManagerRole } from "@/types/api";
/**Manager/admin task management page.*/

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ClipboardList, Plus } from "lucide-react";

import { PageHeader } from "@/components/data-display";
import { Page, PageSection } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { asRows } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { employeesApi } from "@/services/api/employees";
import { useAuthStore } from "@/stores/auth";

import { TaskDashboardCards, TaskFilters, TaskForm, TaskTable } from "../components/TaskComponents";
import { useTaskAction, useTaskDashboard, useTasks } from "../hooks/tasks.queries";

export function TaskManagementPage() {
  const role = useAuthStore((s) => s.user?.role);
  const canManage = isManagerRole(role);
  const panel = panelForRole(role);
  const [params, setParams] = useState<Record<string, string | undefined>>({});
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();
  const tasks = useTasks(params);
  const dashboard = useTaskDashboard();
  const action = useTaskAction();
  const branches = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
  });
  const employees = useQuery({
    queryKey: ["employees", "list"],
    queryFn: () => employeesApi.list({ page_size: 100 }),
  });

  return (
    <Page>
      <PageHeader
        title="Vazifalar boshqaruvi"
        description="Vazifalar, tayinlashlar va tekshirish navbati."
        actions={
          canManage ? (
            <Button onClick={() => setCreating(true)}>
              <Plus size={18} aria-hidden="true" /> Yangi vazifa
            </Button>
          ) : undefined
        }
      />
      <PageSection title="Ko‘rsatkichlar" description="Barcha vazifalar bo‘yicha jamlanma.">
        {dashboard.isLoading && <LoadingState label="Vazifa ko‘rsatkichlari yuklanmoqda…" />}
        {dashboard.isError && (
          <ErrorState error={dashboard.error} onRetry={() => void dashboard.refetch()} />
        )}
        {dashboard.data && <TaskDashboardCards data={dashboard.data} />}
      </PageSection>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ClipboardList size={18} aria-hidden="true" className="text-ink-600" />
            <CardTitle>Vazifalar ro‘yxati</CardTitle>
          </div>
          {tasks.data && (
            <span className="text-caption tabular-nums text-ink-600">
              {tasks.data.count} ta vazifa
            </span>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <TaskFilters
            params={params}
            onChange={setParams}
            branches={asRows(branches.data).map((b) => ({ id: b.id, name: b.name }))}
          />
          {tasks.isError && <ErrorState error={tasks.error} onRetry={() => void tasks.refetch()} />}
          {!tasks.isError && (
            <TaskTable
              rows={tasks.data?.results ?? []}
              loading={tasks.isLoading}
              onOpen={(id) => navigate(`/${panel}/tasks/${id}`)}
              showActions={canManage}
              onAction={(id, name) => void action.mutateAsync({ id, action: name })}
              emptyAction={
                canManage ? (
                  <Button onClick={() => setCreating(true)}>
                    <Plus size={18} aria-hidden="true" /> Yangi vazifa
                  </Button>
                ) : undefined
              }
            />
          )}
        </CardContent>
      </Card>
      <TaskForm
        open={creating}
        onClose={() => setCreating(false)}
        branches={asRows(branches.data).map((b) => ({ id: b.id, name: b.name }))}
        employees={asRows(employees.data).map((e) => ({ id: e.id, full_name: e.full_name }))}
      />
    </Page>
  );
}
