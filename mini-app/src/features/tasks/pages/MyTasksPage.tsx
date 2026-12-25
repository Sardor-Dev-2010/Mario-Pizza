/**Employee My Tasks page: assigned tasks as touch-friendly cards, server-side filters intact.*/

import { CalendarClock, ChevronRight, ListTodo, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { Page, PageSection } from "@/components/layout/page";
import { PageHeader } from "@/components/data-display";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { asRows } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { formatDateTime } from "@/utils/format";

import { TaskFilters, TaskPriorityBadge, TaskStatusBadge } from "../components/TaskComponents";
import { useMyTasks } from "../hooks/tasks.queries";
import type { TaskRow } from "../types";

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
  const rows: TaskRow[] = tasks.data?.results ?? [];

  return (
    <Page>
      <PageHeader
        title="Mening vazifalarim"
        description="Sizga tayinlangan vazifalar va ularning holati."
      />

      <details className="rounded-card border border-fog bg-card px-4 py-3 shadow-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-label font-bold text-ink">
          <SlidersHorizontal size={18} aria-hidden="true" />
          Filtrlar
          <ChevronRight size={16} className="ml-auto text-ink-400" aria-hidden="true" />
        </summary>
        <div className="mt-3">
          <TaskFilters
            params={params}
            onChange={setParams}
            branches={asRows(branches.data).map((b) => ({ id: b.id, name: b.name }))}
          />
        </div>
      </details>

      <PageSection title="Vazifalar">
        <Card>
          <CardContent>
            {tasks.isLoading && <LoadingState label="Vazifalar yuklanmoqda…" />}
            {tasks.isError && (
              <ErrorState error={tasks.error} onRetry={() => void tasks.refetch()} />
            )}
            {!tasks.isLoading && !tasks.isError && !rows.length && (
              <EmptyState
                title="Vazifa yo‘q"
                description="Tanlangan filtr bo‘yicha vazifa topilmadi."
                icon={<ListTodo size={32} strokeWidth={1.75} aria-hidden="true" />}
              />
            )}
            {rows.length > 0 && (
              <ul className="space-y-3">
                {rows.map((task) => (
                  <li key={task.id} className="rounded-card border border-fog bg-ice/60 p-4">
                    <button
                      type="button"
                      onClick={() => navigate(`/employee/tasks/${task.id}`)}
                      className="flex min-h-11 w-full items-start gap-3 text-left"
                    >
                      <span
                        aria-hidden="true"
                        className="grid size-10 shrink-0 place-items-center rounded-input bg-mist text-brand-600"
                      >
                        <ListTodo size={19} strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-base font-bold text-ink">
                          {task.title}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1 text-caption text-ink-600">
                          <CalendarClock size={13} aria-hidden="true" />
                          {formatDateTime(task.due_at)}
                        </span>
                        <span className="mt-2 flex flex-wrap items-center gap-2">
                          <TaskStatusBadge status={task.status} />
                          <TaskPriorityBadge priority={task.priority} />
                        </span>
                      </span>
                      <ChevronRight
                        size={18}
                        className="mt-2 shrink-0 text-ink-400"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </PageSection>
    </Page>
  );
}
