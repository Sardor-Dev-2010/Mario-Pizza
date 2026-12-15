import { panelForRole } from "@/app/guards/panel";
import { isManagerRole } from "@/types/api";
/**Manager/admin task management page.*/

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { PageHeader } from "@/components/data-display";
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
    <section className="space-y-5">
      <PageHeader
        title="Vazifalar boshqaruvi"
        description="Vazifalar, tayinlashlar va tekshirish navbati."
        actions={
          canManage ? <Button onClick={() => setCreating(true)}>Yangi vazifa</Button> : undefined
        }
      />
      {dashboard.data && <TaskDashboardCards data={dashboard.data} />}
      <Card>
        <CardHeader>
          <CardTitle>Vazifalar ro‘yxati</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <TaskFilters
            params={params}
            onChange={setParams}
            branches={asRows(branches.data).map((b) => ({ id: b.id, name: b.name }))}
          />
          {tasks.isLoading && <LoadingState />}
          {tasks.isError && <ErrorState error={tasks.error} onRetry={() => void tasks.refetch()} />}
          {tasks.data && (
            <TaskTable
              rows={tasks.data.results}
              onOpen={(id) => navigate(`/${panel}/tasks/${id}`)}
              showActions={canManage}
              onAction={(id, name) => void action.mutateAsync({ id, action: name })}
              emptyAction={
                canManage ? (
                  <Button onClick={() => setCreating(true)}>Yangi vazifa</Button>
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
    </section>
  );
}
