/**Shared task UI components following DESIGN.md.*/

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";

import { DataTable, type Column } from "@/components/data-display";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/feedback";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { formatDateTime } from "@/utils/format";

import { useCreateTask } from "../hooks/tasks.queries";
import {
  taskCreateSchema,
  commentSchema,
  rejectSchema,
  type TaskCreateValues,
} from "../schemas/tasks.schemas";
import type {
  ChecklistItem,
  TaskDashboard,
  TaskHistoryEntry,
  TaskPriority,
  TaskRow,
  TaskStatus,
} from "../types";

const statusLabels: Record<TaskStatus, string> = {
  DRAFT: "Qoralama",
  OPEN: "Ochiq",
  IN_PROGRESS: "Bajarilmoqda",
  SUBMITTED: "Tekshiruvda",
  COMPLETED: "Bajarildi",
  REJECTED: "Rad etildi",
  CANCELLED: "Bekor qilindi",
};

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const tone =
    status === "COMPLETED"
      ? "present"
      : status === "REJECTED" || status === "CANCELLED"
        ? "absent"
        : status === "SUBMITTED"
          ? "late"
          : "off";
  return <StatusBadge tone={tone}>{statusLabels[status] ?? status}</StatusBadge>;
}

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  const tone = priority === "URGENT" ? "absent" : priority === "HIGH" ? "late" : "off";
  const label = { LOW: "Past", NORMAL: "Oddiy", HIGH: "Yuqori", URGENT: "Shoshilinch" }[priority];
  return <StatusBadge tone={tone}>{label}</StatusBadge>;
}

export function TaskTable({
  rows,
  onOpen,
  onAction,
  showActions = false,
  emptyAction,
}: {
  rows: TaskRow[];
  onOpen: (id: string) => void;
  onAction?: (id: string, action: string, payload?: object) => void;
  showActions?: boolean;
  /**Primary action shown when the filtered list is empty. */
  emptyAction?: ReactNode;
}) {
  const columns: Column<TaskRow>[] = [
    {
      key: "title",
      header: "Vazifa",
      cell: (row) => (
        <button
          className="inline-flex min-h-11 items-center text-left font-semibold text-brand-600 hover:underline md:min-h-6"
          onClick={() => onOpen(row.id)}
        >
          {row.title}
        </button>
      ),
    },
    {
      key: "priority",
      header: "Ustuvorlik",
      cell: (row) => <TaskPriorityBadge priority={row.priority} />,
    },
    { key: "status", header: "Holat", cell: (row) => <TaskStatusBadge status={row.status} /> },
    {
      key: "branch",
      header: "Filial",
      cell: (row) => (row.branch_name ? row.branch_name : "Ko‘rsatilmagan"),
    },
    { key: "due", header: "Muddat", cell: (row) => formatDateTime(row.due_at) },
    { key: "assignees", header: "Xodimlar", cell: (row) => row.assignee_count, numeric: true },
    ...(showActions && onAction
      ? [
          {
            key: "actions",
            header: "",
            cell: (row: TaskRow) => (
              <div className="flex flex-wrap gap-2">
                {row.status === "DRAFT" && (
                  <button
                    className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
                    onClick={() => onAction(row.id, "publish")}
                  >
                    Ochish
                  </button>
                )}
                {row.status === "SUBMITTED" && (
                  <button
                    className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
                    onClick={() => onAction(row.id, "verify")}
                  >
                    Tasdiqlash
                  </button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];
  if (!rows.length)
    return (
      <EmptyState
        title="Vazifa yo‘q"
        description="Tanlangan filtr bo‘yicha vazifa topilmadi."
        action={emptyAction}
      />
    );
  return <DataTable columns={columns} rows={rows} />;
}

export function TaskDashboardCards({ data }: { data?: TaskDashboard }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <StatCard label="Jami vazifalar" value={data?.total ?? 0} />
      <StatCard label="Ochiq" value={data?.open ?? 0} />
      <StatCard label="Bajarilmoqda" value={data?.in_progress ?? 0} />
      <StatCard
        label="Tekshiruvda"
        value={data?.submitted ?? 0}
        tone="late"
        neutral={!data?.submitted}
      />
      <StatCard
        label="Bajarildi"
        value={data?.completed ?? 0}
        tone="present"
        neutral={!data?.completed}
      />
      <StatCard
        label="Muddati o‘tgan"
        value={data?.overdue ?? 0}
        tone="absent"
        neutral={!data?.overdue}
      />
    </div>
  );
}

export function TaskFilters({
  params,
  onChange,
  branches,
}: {
  params: Record<string, string | undefined>;
  onChange: (next: Record<string, string | undefined>) => void;
  branches: { id: string; name: string }[];
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end">
      <div className="col-span-2 min-w-0 sm:min-w-56 sm:flex-1">
        <Label htmlFor="task-search">Qidirish</Label>
        <Input
          id="task-search"
          value={params.search ?? ""}
          onChange={(e) => onChange({ ...params, search: e.target.value })}
          placeholder="Vazifa nomi"
        />
      </div>
      <div className="min-w-0">
        <Label htmlFor="task-branch">Filial</Label>
        <Select
          id="task-branch"
          value={params.branch_id ?? ""}
          onChange={(e) => onChange({ ...params, branch_id: e.target.value || undefined })}
          className="w-full sm:w-44"
        >
          <option value="">Barchasi</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="min-w-0">
        <Label htmlFor="task-status">Holat</Label>
        <Select
          id="task-status"
          value={params.status ?? ""}
          onChange={(e) => onChange({ ...params, status: e.target.value || undefined })}
          className="w-full sm:w-44"
        >
          <option value="">Barchasi</option>
          {(Object.keys(statusLabels) as TaskStatus[]).map((s) => (
            <option key={s} value={s}>
              {statusLabels[s]}
            </option>
          ))}
        </Select>
      </div>
      <div className="min-w-0">
        <Label htmlFor="task-priority">Ustuvorlik</Label>
        <Select
          id="task-priority"
          value={params.priority ?? ""}
          onChange={(e) => onChange({ ...params, priority: e.target.value || undefined })}
          className="w-full sm:w-40"
        >
          <option value="">Barchasi</option>
          <option value="LOW">Past</option>
          <option value="NORMAL">Oddiy</option>
          <option value="HIGH">Yuqori</option>
          <option value="URGENT">Shoshilinch</option>
        </Select>
      </div>
    </div>
  );
}

export function TaskForm({
  open,
  onClose,
  branches,
  employees,
}: {
  open: boolean;
  onClose: () => void;
  branches: { id: string; name: string }[];
  employees: { id: string; full_name: string }[];
}) {
  const create = useCreateTask();
  const form = useForm<TaskCreateValues>({
    resolver: zodResolver(taskCreateSchema),
    defaultValues: {
      branch_id: branches[0]?.id ?? "",
      title: "",
      description: "",
      category: "DAILY_OPERATIONS",
      priority: "NORMAL",
      start_at: new Date().toISOString().slice(0, 16),
      due_at: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
      assignees: [],
      checklist: [],
    },
  });
  const [assignees, setAssignees] = useState<string[]>([]);
  const [checklist, setChecklist] = useState<string[]>([]);
  return (
    <Dialog open={open} onClose={onClose} title="Yangi vazifa">
      <form
        onSubmit={form.handleSubmit(async (values) => {
          await create.mutateAsync({ ...values, assignees, checklist });
          onClose();
        })}
        className="space-y-3"
      >
        <div>
          <Label htmlFor="task-title">Nomi</Label>
          <Input id="task-title" {...form.register("title")} />
          <FieldError message={form.formState.errors.title?.message} />
        </div>
        <div>
          <Label htmlFor="task-desc">Tavsif</Label>
          <Textarea id="task-desc" {...form.register("description")} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="task-form-branch">Filial</Label>
            <Select id="task-form-branch" {...form.register("branch_id")}>
              <option value="">Tanlang</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
            <FieldError message={form.formState.errors.branch_id?.message} />
          </div>
          <div>
            <Label htmlFor="task-form-priority">Ustuvorlik</Label>
            <Select id="task-form-priority" {...form.register("priority")}>
              <option value="LOW">Past</option>
              <option value="NORMAL">Oddiy</option>
              <option value="HIGH">Yuqori</option>
              <option value="URGENT">Shoshilinch</option>
            </Select>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="task-start">Boshlanishi</Label>
            <Input id="task-start" type="datetime-local" {...form.register("start_at")} />
          </div>
          <div>
            <Label htmlFor="task-due">Muddati</Label>
            <Input id="task-due" type="datetime-local" {...form.register("due_at")} />
            <FieldError message={form.formState.errors.due_at?.message} />
          </div>
        </div>
        <div>
          <Label>Xodimlar</Label>
          <div className="flex flex-wrap gap-2">
            {employees.map((e) => (
              <button
                type="button"
                key={e.id}
                onClick={() =>
                  setAssignees((prev) =>
                    prev.includes(e.id) ? prev.filter((x) => x !== e.id) : [...prev, e.id],
                  )
                }
                className={`min-h-11 rounded-pill px-3 text-label ${assignees.includes(e.id) ? "bg-indigo text-white" : "border border-fog bg-white text-ink"}`}
              >
                {e.full_name}
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label>Tekshiruv bandlari</Label>
          <Input
            placeholder="Band nomi"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const v = e.currentTarget.value.trim();
                if (v) {
                  setChecklist((prev) => [...prev, v]);
                  e.currentTarget.value = "";
                }
              }
            }}
          />
          <ul className="mt-2 space-y-1">
            {checklist.map((c, i) => (
              <li key={i} className="text-label text-ink-600">
                {c}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" disabled={create.isPending}>
            Yaratish
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function TaskChecklistView({
  items,
  onComplete,
  canComplete,
}: {
  items: ChecklistItem[];
  onComplete: (id: string) => void;
  canComplete: boolean;
}) {
  if (!items.length) return <p className="text-base text-ink-600">Tekshiruv bandlari yo‘q.</p>;
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex items-center justify-between gap-3 rounded-input border border-fog p-3"
        >
          <div>
            <p className="text-base text-ink">
              {item.title}{" "}
              {item.is_required && <span className="text-label text-brand-600">*</span>}
            </p>
            {item.description && <p className="text-caption text-ink-600">{item.description}</p>}
          </div>
          {canComplete && !item.completed && (
            <Button variant="secondary" onClick={() => onComplete(item.id)}>
              Bajarildi
            </Button>
          )}
          {item.completed && <StatusBadge tone="present">Bajarildi</StatusBadge>}
        </li>
      ))}
    </ul>
  );
}

export function TaskComments({
  comments,
  onSubmit,
  canComment,
}: {
  comments: { id: string; author_name: string; message: string; created_at: string }[];
  onSubmit: (message: string) => void;
  canComment: boolean;
}) {
  const form = useForm<{ message: string }>({
    resolver: zodResolver(commentSchema),
    defaultValues: { message: "" },
  });
  return (
    <div className="space-y-3">
      {comments.length ? (
        <ul className="space-y-2">
          {comments.map((c) => (
            <li key={c.id} className="rounded-input bg-mist p-3">
              <p className="text-label text-ink-600">
                {c.author_name} · {formatDateTime(c.created_at)}
              </p>
              <p className="mt-1 text-base text-ink">{c.message}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-base text-ink-600">Hali izoh yo‘q.</p>
      )}
      {canComment && (
        <form
          onSubmit={form.handleSubmit(async (v) => {
            onSubmit(v.message);
            form.reset();
          })}
          className="flex gap-2"
        >
          <Input {...form.register("message")} placeholder="Izoh yozing" aria-label="Izoh" />
          <Button type="submit">Yuborish</Button>
        </form>
      )}
    </div>
  );
}

export function TaskHistoryView({ entries }: { entries: TaskHistoryEntry[] }) {
  if (!entries.length) return <p className="text-base text-ink-600">Tarix yozuvlari yo‘q.</p>;
  return (
    <ol className="space-y-2">
      {entries.map((entry, i) => (
        <li key={i} className="flex flex-wrap justify-between gap-2 border-b border-fog pb-2">
          <span className="font-mono text-label">{formatDateTime(entry.at)}</span>
          <span className="text-label text-ink">
            {entry.action.replace("task.", "").replaceAll(".", " ")} · {entry.actor_name}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function RejectDialog({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const form = useForm<{ reason: string }>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { reason: "" },
  });
  return (
    <Dialog open={open} onClose={onClose} title="Vazifani rad etish">
      <form
        onSubmit={form.handleSubmit((v) => {
          onConfirm(v.reason);
          onClose();
        })}
        className="space-y-3"
      >
        <div>
          <Label htmlFor="reject-reason">Sabab</Label>
          <Textarea id="reject-reason" {...form.register("reason")} />
          <FieldError message={form.formState.errors.reason?.message} />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit">Rad etish</Button>
        </div>
      </form>
    </Dialog>
  );
}
