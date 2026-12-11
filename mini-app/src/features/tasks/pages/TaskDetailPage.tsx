import { isManagerRole } from "@/types/api";
/**Task detail with checklist, comments, history and role-aware actions.*/

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";

import { PageHeader } from "@/components/data-display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/stores/auth";
import { formatDateTime } from "@/utils/format";

import { tasksApi } from "../api/tasks.api";

import {
  RejectDialog,
  TaskComments,
  TaskHistoryView,
  TaskPriorityBadge,
  TaskStatusBadge,
  TaskChecklistView,
} from "../components/TaskComponents";
import {
  useAddChecklist,
  useAddComment,
  useCompleteChecklist,
  useTask,
  useTaskAction,
} from "../hooks/tasks.queries";

export function TaskDetailPage() {
  const { taskId = "" } = useParams();
  const task = useTask(taskId);
  const user = useAuthStore((s) => s.user);
  const role = user?.role;
  const action = useTaskAction();
  const comment = useAddComment(taskId);
  const complete = useCompleteChecklist(taskId);
  const addItem = useAddChecklist(taskId);
  const [rejecting, setRejecting] = useState(false);
  const [newItem, setNewItem] = useState("");

  if (task.isLoading) return <LoadingState label="Vazifa yuklanmoqda…" />;
  if (task.isError || !task.data)
    return <ErrorState error={task.error} onRetry={() => void task.refetch()} />;

  const detail = task.data;
  const isAssignee = (detail.assignments ?? []).some((a) => a.employee === user?.id);
  const canManage = isManagerRole(role);
  const canAct = (name: string) => {
    if (name === "verify" || name === "reject" || name === "publish" || name === "cancel")
      return canManage;
    return isAssignee;
  };

  return (
    <section className="space-y-5">
      <PageHeader
        title={detail.title}
        description={`${detail.branch_name} · ${formatDateTime(detail.due_at)}`}
      />
      <Card>
        <CardHeader>
          <CardTitle>Tafsilotlar</CardTitle>
          <div className="flex gap-2">
            <TaskStatusBadge status={detail.status} />
            <TaskPriorityBadge priority={detail.priority} />
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-base text-ink-600">{detail.description || "Tavsif yo‘q."}</p>
          {detail.rejection_reason && (
            <p className="mt-3 rounded-input bg-mist p-3 text-label text-brand-600">
              Rad etish sababi: {detail.rejection_reason}
            </p>
          )}
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-label text-ink-600">Boshlanishi</dt>
              <dd className="font-mono text-label">{formatDateTime(detail.start_at)}</dd>
            </div>
            <div>
              <dt className="text-label text-ink-600">Muddati</dt>
              <dd className="font-mono text-label">{formatDateTime(detail.due_at)}</dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {canAct("start") && detail.status === "OPEN" && (
              <Button
                disabled={action.isPending}
                onClick={() => void action.mutateAsync({ id: taskId, action: "start" })}
              >
                Boshlash
              </Button>
            )}
            {canAct("submit") &&
              (detail.status === "IN_PROGRESS" || detail.status === "REJECTED") && (
                <Button
                  disabled={action.isPending}
                  onClick={() => void action.mutateAsync({ id: taskId, action: "submit" })}
                >
                  Tekshirishga yuborish
                </Button>
              )}
            {canAct("verify") && detail.status === "SUBMITTED" && (
              <Button
                disabled={action.isPending}
                onClick={() => void action.mutateAsync({ id: taskId, action: "verify" })}
              >
                Tasdiqlash
              </Button>
            )}
            {canAct("reject") && detail.status === "SUBMITTED" && (
              <Button
                variant="secondary"
                disabled={action.isPending}
                onClick={() => setRejecting(true)}
              >
                Rad etish
              </Button>
            )}
            {canAct("cancel") && !["COMPLETED", "CANCELLED"].includes(detail.status) && (
              <Button
                variant="ghost"
                disabled={action.isPending}
                onClick={() => void action.mutateAsync({ id: taskId, action: "cancel" })}
              >
                Bekor qilish
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tekshiruv ro‘yxati</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <TaskChecklistView
            items={detail.checklist}
            canComplete={isAssignee}
            onComplete={(id) => void complete.mutateAsync(id)}
          />
          {canManage && !["COMPLETED", "CANCELLED"].includes(detail.status) && (
            <div className="flex gap-2">
              <Input
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                placeholder="Yangi band"
                aria-label="Yangi tekshiruv bandi"
              />
              <Button
                variant="secondary"
                onClick={() => {
                  if (newItem.trim()) {
                    void addItem.mutateAsync(newItem.trim());
                    setNewItem("");
                  }
                }}
              >
                Qo‘shish
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Izohlar</CardTitle>
        </CardHeader>
        <CardContent>
          <TaskComments
            comments={detail.comments}
            canComment={isAssignee || canManage}
            onSubmit={(message) => void comment.mutateAsync(message)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tarix</CardTitle>
        </CardHeader>
        <CardContent>
          <TaskHistoryViewWrapper taskId={taskId} />
        </CardContent>
      </Card>

      <RejectDialog
        open={rejecting}
        onClose={() => setRejecting(false)}
        onConfirm={(reason) =>
          void action.mutateAsync({ id: taskId, action: "reject", payload: { reason } })
        }
      />
    </section>
  );
}

function TaskHistoryViewWrapper({ taskId }: { taskId: string }) {
  const history = useQuery({
    queryKey: ["tasks", "history", taskId],
    queryFn: () => tasksApi.history(taskId),
  });
  if (history.isLoading) return <LoadingState />;
  return <TaskHistoryView entries={history.data ?? []} />;
}
