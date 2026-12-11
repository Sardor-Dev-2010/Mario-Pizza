/**Employee My Tasks page: server-side filters and assigned tasks only.*/

import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { useMyTasks } from "../hooks/tasks.queries";
import { TaskFilters, TaskTable } from "../components/TaskComponents";
import { branchesApi } from "@/services/api/branches";
import { useQuery } from "@tanstack/react-query";
import { asRows } from "@/hooks";

export function MyTasksPage() {
  // Default to all assigned tasks: a status filter here used to hide newly
  // assigned OPEN tasks from the employee.
  const [params, setParams] = useState<Record<string, string | undefined>>({});
  const tasks = useMyTasks(params);
  const branches = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
  });
  const navigate = useNavigate();

  return (
    <section className="space-y-5">
      <PageHeader
        title="Mening vazifalarim"
        description="Sizga tayinlangan vazifalar va ularning holati."
      />
      <Card>
        <CardHeader>
          <CardTitle>Vazifalar</CardTitle>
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
              onOpen={(id) => navigate(`/employee/tasks/${id}`)}
            />
          )}
        </CardContent>
      </Card>
    </section>
  );
}
