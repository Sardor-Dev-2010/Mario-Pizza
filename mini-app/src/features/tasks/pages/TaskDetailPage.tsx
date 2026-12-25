import { isManagerRole } from "@/types/api";
/**Task detail with checklist, comments, history and role-aware actions.*/

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCircle2,
  MessageSquare,
  Play,
  Send,
  XCircle,
} from "lucide-react";

import { PageHeader } from "@/components/data-display";
import { panelForRole } from "@/app/guards/panel";
import { Page } from "@/components/layout/page";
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

  if (task.isLoading)
    return (
      <Page>
        <LoadingState label="Vazifa yuklanmoqda…" />
      </Page>
    );
  if (task.isError || !task.data)
    return (
      <Page>
        <ErrorState error={task.error} onRetry={() => void task.refetch()} />
      </Page>
    );

  const detail = task.data;
  const isAssignee = (detail.assignments ?? []).some((a) => a.employee === user?.id);
  const canManage = isManagerRole(role);
  const canAct = (name: string) => {
    if (name === "verify" || name === "reject" || name === "publish" || name === "cancel")
      return canManage;
    return isAssignee;
  };

  return (
    <Page>
      <PageHeader
        title={detail.title}
        description={`${detail.branch_name} · Muddat: ${formatDateTime(detail.due_at)}`}
        backTo={{
          label: "Vazifalarga qaytish",
          to: role === "EMPLOYEE" ? "/employee/tasks/my" : `/${panelForRole(role)}/tasks`,
        }}
        actions={
          <>
            <TaskStatusBadge status={detail.status} />
            <TaskPriorityBadge priority={detail.priority} />
          </>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>Tafsilotlar</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-base text-ink-600">{detail.description || "Tavsif yo‘q."}</p>
          {detail.rejection_reason && (
            <p className="mt-3 flex items-start gap-2 rounded-input bg-absent-bg p-3 text-label text-absent">
              <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
              <span>Rad etish sababi: {detail.rejection_reason}</span>
            </p>
          )}
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-input border border-fog bg-ice p-3">
              <dt className="flex items-center gap-1.5 text-label text-ink-600">
                <CalendarClock size={14} aria-hidden="true" /> Boshlanishi
              </dt>
              <dd className="mt-1 font-mono text-label tabular-nums">
                {formatDateTime(detail.start_at)}
              </dd>
            </div>
            <div className="rounded-input border border-fog bg-ice p-3">
              <dt className="flex items-center gap-1.5 text-label text-ink-600">
                <CalendarClock size={14} aria-hidden="true" /> Muddati
              </dt>
              <dd className="mt-1 font-mono text-label tabular-nums">
                {formatDateTime(detail.due_at)}
              </dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {canAct("start") && detail.status === "OPEN" && (
              <Button
                disabled={action.isPending}
                onClick={() => action.mutate({ id: taskId, action: "start" })}
              >
                <Play size={16} aria-hidden="true" /> Boshlash
              </Button>
            )}
            {canAct("submit") &&
              (detail.status === "IN_PROGRESS" || detail.status === "REJECTED") && (
                <Button
                  disabled={action.isPending}
                  onClick={() => action.mutate({ id: taskId, action: "submit" })}
                >
                  <Send size={16} aria-hidden="true" /> Tekshirishga yuborish
                </Button>
              )}
            {canAct("verify") && detail.status === "SUBMITTED" && (
              <Button
                disabled={action.isPending}
                onClick={() => action.mutate({ id: taskId, action: "verify" })}
              >
                <CheckCircle2 size={16} aria-hidden="true" /> Tasdiqlash
              </Button>
            )}
            {canAct("reject") && detail.status === "SUBMITTED" && (
              <Button
                variant="secondary"
                disabled={action.isPending}
                onClick={() => setRejecting(true)}
              >
                <XCircle size={16} aria-hidden="true" /> Rad etish
              </Button>
            )}
            {canAct("cancel") && !["COMPLETED", "CANCELLED"].includes(detail.status) && (
              <Button
                variant="ghost"
                disabled={action.isPending}
                onClick={() => action.mutate({ id: taskId, action: "cancel" })}
              >
                <Ban size={16} aria-hidden="true" /> Bekor qilish
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tekshiruv ro‘yxati</CardTitle>
          {detail.checklist.length > 0 && (
            <span className="text-caption tabular-nums text-ink-600">
              {detail.checklist.filter((item) => item.completed).length} / {detail.checklist.length}{" "}
              bajarilgan
            </span>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          <TaskChecklistView
            items={detail.checklist}
            canComplete={isAssignee}
            onComplete={(id) => complete.mutate(id)}
          />
          {canManage && !["COMPLETED", "CANCELLED"].includes(detail.status) && (
            <div className="flex gap-2">
              <Input
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                placeholder="Yangi band…"
                aria-label="Yangi tekshiruv bandi"
              />
              <Button
                variant="secondary"
                disabled={addItem.isPending}
                onClick={() => {
                  if (newItem.trim()) {
                    addItem.mutate(newItem.trim());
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
          <div className="flex items-center gap-2">
            <MessageSquare size={18} aria-hidden="true" className="text-ink-600" />
            <CardTitle>Izohlar</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <TaskComments
            comments={detail.comments}
            canComment={isAssignee || canManage}
            onSubmit={(message) => comment.mutate(message)}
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
        onConfirm={(reason) => action.mutate({ id: taskId, action: "reject", payload: { reason } })}
      />
    </Page>
  );
}

function TaskHistoryViewWrapper({ taskId }: { taskId: string }) {
  const history = useQuery({
    queryKey: ["tasks", "history", taskId],
    queryFn: () => tasksApi.history(taskId),
  });
  if (history.isLoading) return <LoadingState />;
  if (history.isError)
    return <ErrorState error={history.error} onRetry={() => void history.refetch()} />;
  return <TaskHistoryView entries={history.data ?? []} />;
}
