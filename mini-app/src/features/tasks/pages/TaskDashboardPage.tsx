/**Task dashboard with real counts and operational reports.*/

import { panelForRole } from "@/app/guards/panel";
import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { branchesApi } from "@/services/api/branches";
import { useAuthStore } from "@/stores/auth";
import { asRows } from "@/hooks";

import { TaskDashboardCards } from "../components/TaskComponents";
import { useTaskDashboard, useTasks } from "../hooks/tasks.queries";
import { useNavigate } from "react-router-dom";
import { TaskTable } from "../components/TaskComponents";

export function TaskDashboardPage() {
  const role = useAuthStore((s) => s.user?.role);
  const dashboard = useTaskDashboard();
  const submitted = useTasks({ status: "SUBMITTED" });
  const branches = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
  });
  const navigate = useNavigate();
  const panel = panelForRole(role);

  return (
    <section className="space-y-5">
      <PageHeader
        title="Vazifalar monitoringi"
        description="Filiallar bo‘yicha vazifa holati va tekshirish navbati."
      />
      {dashboard.isLoading && <LoadingState />}
      {dashboard.isError && (
        <ErrorState error={dashboard.error} onRetry={() => void dashboard.refetch()} />
      )}
      {dashboard.data && <TaskDashboardCards data={dashboard.data} />}
      <Card>
        <CardHeader>
          <CardTitle>Tekshirish navbati</CardTitle>
        </CardHeader>
        <CardContent>
          {submitted.isLoading && <LoadingState />}
          {submitted.data && (
            <TaskTable
              rows={submitted.data.results}
              onOpen={(id) => navigate(`/${panel}/tasks/${id}`)}
            />
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Filiallar</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {asRows(branches.data).map((branch) => (
              <li
                key={branch.id}
                className="flex items-center justify-between border-b border-fog py-2"
              >
                <span className="text-base text-ink">{branch.name}</span>
                <span className="text-label text-ink-600">
                  {role === "EMPLOYEE" ? "ko‘rish cheklangan" : "boshqaruv ruxsati"}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </section>
  );
}
