/**Shared task UI components following DESIGN.md.*/

import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  Clock3,
  Flag,
  MessageSquare,
  PlayCircle,
  Search,
  Send,
  XCircle,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";

import { DataTable, type Column } from "@/components/data-display";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { formatDateTime, initials } from "@/utils/format";
import { auditActionLabel, statusLabel } from "@/utils/labels";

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

const TASK_STATUSES: TaskStatus[] = [
  "DRAFT",
  "OPEN",
  "IN_PROGRESS",
  "SUBMITTED",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
];

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const tone =
    status === "COMPLETED"
      ? "present"
      : status === "REJECTED" || status === "CANCELLED"
        ? "absent"
        : status === "SUBMITTED"
          ? "late"
          : "off";
  const icon =
    status === "COMPLETED" ? (
      <CheckCircle2 size={14} aria-hidden="true" />
    ) : status === "REJECTED" || status === "CANCELLED" ? (
      <XCircle size={14} aria-hidden="true" />
    ) : status === "SUBMITTED" ? (
      <Clock3 size={14} aria-hidden="true" />
    ) : status === "IN_PROGRESS" ? (
      <PlayCircle size={14} aria-hidden="true" />
    ) : (
      <ClipboardList size={14} aria-hidden="true" />
    );
  return (
    <StatusBadge tone={tone} icon={icon}>
      {statusLabel(status)}
    </StatusBadge>
  );
}

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: "Past",
  NORMAL: "Oddiy",
  HIGH: "Yuqori",
  URGENT: "Shoshilinch",
};

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  const tone = priority === "URGENT" ? "absent" : priority === "HIGH" ? "late" : "off";
  return (
    <StatusBadge
      tone={tone}
      icon={
        priority === "URGENT" || priority === "HIGH" ? (
          <AlertTriangle size={14} aria-hidden="true" />
        ) : (
          <Flag size={14} aria-hidden="true" />
        )
      }
    >
      {PRIORITY_LABELS[priority]}
    </StatusBadge>
  );
}

export function TaskTable({
  rows,
  onOpen,
  onAction,
  showActions = false,
  emptyAction,
  loading = false,
}: {
  rows: TaskRow[];
  onOpen: (id: string) => void;
  onAction?: (id: string, action: string, payload?: object) => void;
  showActions?: boolean;
  /**Primary action shown when the filtered list is empty. */
  emptyAction?: ReactNode;
  loading?: boolean;
}) {
  const columns: Column<TaskRow>[] = [
    {
      key: "title",
      header: "Vazifa",
      cell: (row) => (
        <button
          className="inline-flex min-h-11 min-w-11 items-center text-left font-semibold text-brand-600 hover:underline"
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
      hideOnMobile: true,
      cell: (row) => (row.branch_name ? row.branch_name : "Ko‘rsatilmagan"),
    },
    {
      key: "due",
      header: "Muddat",
      hideOnMobile: true,
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">{formatDateTime(row.due_at)}</span>
      ),
    },
    { key: "assignees", header: "Xodimlar", cell: (row) => row.assignee_count, numeric: true },
    ...(showActions && onAction
      ? [
          {
            key: "actions",
            header: <span className="sr-only">Harakatlar</span>,
            cell: (row: TaskRow) => (
              <div className="flex flex-wrap justify-end gap-1">
                {row.status === "DRAFT" && (
                  <Button size="sm" variant="ghost" onClick={() => onAction(row.id, "publish")}>
                    Ochish
                  </Button>
                )}
                {row.status === "SUBMITTED" && (
                  <Button size="sm" variant="ghost" onClick={() => onAction(row.id, "verify")}>
                    Tasdiqlash
                  </Button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];
  if (!rows.length && !loading)
    return (
      <EmptyState
        title="Vazifa yo‘q"
        description="Tanlangan filtr bo‘yicha vazifa topilmadi."
        action={emptyAction}
      />
    );
  return <DataTable columns={columns} rows={rows} loading={loading} caption="Vazifalar ro‘yxati" />;
}

export function TaskDashboardCards({ data }: { data?: TaskDashboard }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <StatCard
        label="Jami vazifalar"
        value={data?.total ?? 0}
        icon={<ClipboardList size={16} aria-hidden="true" />}
      />
      <StatCard
        label="Ochiq"
        value={data?.open ?? 0}
        icon={<Flag size={16} aria-hidden="true" />}
      />
      <StatCard
        label="Bajarilmoqda"
        value={data?.in_progress ?? 0}
        icon={<PlayCircle size={16} aria-hidden="true" />}
      />
      <StatCard
        label="Tekshiruvda"
        value={data?.submitted ?? 0}
        tone="late"
        neutral={!data?.submitted}
        icon={<Clock3 size={16} aria-hidden="true" />}
      />
      <StatCard
        label="Bajarildi"
        value={data?.completed ?? 0}
        tone="present"
        neutral={!data?.completed}
        icon={<CheckCircle2 size={16} aria-hidden="true" />}
      />
      <StatCard
        label="Muddati o‘tgan"
        value={data?.overdue ?? 0}
        tone="absent"
        neutral={!data?.overdue}
        icon={<AlertTriangle size={16} aria-hidden="true" />}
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
        <div className="relative">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"
          />
          <Input
            id="task-search"
            value={params.search ?? ""}
            onChange={(e) => onChange({ ...params, search: e.target.value })}
            placeholder="Vazifa nomi…"
            className="pl-9"
          />
        </div>
      </div>
      <div className="min-w-0">
        <Field label="Filial" htmlFor="task-branch">
          <Select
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
        </Field>
      </div>
      <div className="min-w-0">
        <Field label="Holat" htmlFor="task-status">
          <Select
            value={params.status ?? ""}
            onChange={(e) => onChange({ ...params, status: e.target.value || undefined })}
            className="w-full sm:w-44"
          >
            <option value="">Barchasi</option>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="min-w-0">
        <Field label="Ustuvorlik" htmlFor="task-priority">
          <Select
            value={params.priority ?? ""}
            onChange={(e) => onChange({ ...params, priority: e.target.value || undefined })}
            className="w-full sm:w-40"
          >
            <option value="">Barchasi</option>
            {(Object.keys(PRIORITY_LABELS) as TaskPriority[]).map((priority) => (
              <option key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </div>
  );
}

const taskFormDefaults = (branchId: string): TaskCreateValues => ({
  branch_id: branchId,
  title: "",
  description: "",
  category: "DAILY_OPERATIONS",
  priority: "NORMAL",
  start_at: new Date().toISOString().slice(0, 16),
  due_at: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
  assignees: [],
  checklist: [],
});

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
    defaultValues: taskFormDefaults(branches[0]?.id ?? ""),
  });
  const [assignees, setAssignees] = useState<string[]>([]);
  const [checklist, setChecklist] = useState<string[]>([]);
  const wasOpen = useRef(false);
  // The dialog stays mounted: start clean every time it opens instead of
  // reusing the previous task's fields.
  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset(taskFormDefaults(branches[0]?.id ?? ""));
      setAssignees([]);
      setChecklist([]);
    }
    wasOpen.current = open;
  }, [open, branches, form]);
  // Branches may arrive after the dialog was mounted.
  useEffect(() => {
    if (open && !form.getValues("branch_id") && branches[0]) {
      form.setValue("branch_id", branches[0].id);
    }
  }, [branches, open, form]);
  return (
    <Dialog open={open} onClose={onClose} title="Yangi vazifa">
      <form
        onSubmit={form.handleSubmit(async (values) => {
          await create.mutateAsync({ ...values, assignees, checklist });
          onClose();
        })}
        className="space-y-3"
      >
        <Field label="Nomi" htmlFor="task-title" error={form.formState.errors.title?.message}>
          <Input {...form.register("title")} />
        </Field>
        <Field label="Tavsif" htmlFor="task-desc">
          <Textarea {...form.register("description")} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="Filial"
            htmlFor="task-form-branch"
            error={form.formState.errors.branch_id?.message}
          >
            <Select {...form.register("branch_id")}>
              <option value="">Tanlang</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Ustuvorlik" htmlFor="task-form-priority">
            <Select {...form.register("priority")}>
              {(Object.keys(PRIORITY_LABELS) as TaskPriority[]).map((priority) => (
                <option key={priority} value={priority}>
                  {PRIORITY_LABELS[priority]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Boshlanishi" htmlFor="task-start">
            {/* Controlled so the formatted facade also tracks form.reset(). */}
            <Input
              type="datetime-local"
              {...form.register("start_at")}
              value={form.watch("start_at")}
            />
          </Field>
          <Field label="Muddati" htmlFor="task-due" error={form.formState.errors.due_at?.message}>
            <Input
              type="datetime-local"
              {...form.register("due_at")}
              value={form.watch("due_at")}
            />
          </Field>
        </div>
        <fieldset>
          <legend className="mb-1 block text-label text-ink-600">Xodimlar</legend>
          <div className="flex flex-wrap gap-2">
            {employees.map((e) => {
              const selected = assignees.includes(e.id);
              return (
                <button
                  type="button"
                  key={e.id}
                  aria-pressed={selected}
                  onClick={() =>
                    setAssignees((prev) =>
                      prev.includes(e.id) ? prev.filter((x) => x !== e.id) : [...prev, e.id],
                    )
                  }
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-pill px-3 text-label transition-colors duration-brand ${
                    selected
                      ? "bg-indigo text-white"
                      : "border border-fog bg-white text-ink hover:bg-mist"
                  }`}
                >
                  {selected && <CheckCircle2 size={14} aria-hidden="true" />}
                  {e.full_name}
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1 block text-label text-ink-600">Tekshiruv bandlari</legend>
          <Input
            aria-label="Tekshiruv bandi"
            placeholder="Band nomi (Enter bilan qo‘shish)…"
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
          {checklist.length > 0 && (
            <ul className="mt-2 space-y-1">
              {checklist.map((c, i) => (
                <li key={i} className="flex items-center gap-2 text-label text-ink-600">
                  <CheckSquare size={14} aria-hidden="true" className="shrink-0" />
                  {c}
                </li>
              ))}
            </ul>
          )}
        </fieldset>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" loading={create.isPending}>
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
          className="flex flex-wrap items-center justify-between gap-3 rounded-input border border-fog bg-white p-3"
        >
          <div className="flex min-w-0 items-start gap-2">
            {item.completed ? (
              <CheckCircle2 size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-present" />
            ) : (
              <CheckSquare size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-400" />
            )}
            <div className="min-w-0">
              <p className="text-base text-ink">
                {item.title}{" "}
                {item.is_required && (
                  <>
                    <span aria-hidden="true" className="text-label text-brand-600">
                      *
                    </span>
                    <span className="sr-only">Majburiy band</span>
                  </>
                )}
              </p>
              {item.description && <p className="text-caption text-ink-600">{item.description}</p>}
            </div>
          </div>
          {canComplete && !item.completed && (
            <Button size="sm" variant="secondary" onClick={() => onComplete(item.id)}>
              Bajarildi
            </Button>
          )}
          {item.completed && (
            <StatusBadge tone="present" icon={<CheckCircle2 size={14} aria-hidden="true" />}>
              Bajarildi
            </StatusBadge>
          )}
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
        <ul className="space-y-3">
          {comments.map((c) => (
            <li key={c.id} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-powder text-label font-bold text-brand-700"
              >
                {initials(c.author_name)}
              </span>
              <div className="min-w-0 flex-1 rounded-card rounded-tl-none border border-fog bg-mist px-3 py-2">
                <p className="flex flex-wrap items-center gap-x-2 text-label text-ink-600">
                  <span className="font-semibold text-ink">{c.author_name}</span>
                  <span className="tabular-nums">{formatDateTime(c.created_at)}</span>
                </p>
                <p className="mt-1 break-words text-base text-ink">{c.message}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2 text-base text-ink-600">
          <MessageSquare size={16} aria-hidden="true" /> Hali izoh yo‘q.
        </p>
      )}
      {canComment && (
        <form
          onSubmit={form.handleSubmit(async (v) => {
            onSubmit(v.message);
            form.reset();
          })}
          className="flex gap-2"
        >
          <Input {...form.register("message")} placeholder="Izoh yozing…" aria-label="Izoh" />
          <Button type="submit">
            <Send size={16} aria-hidden="true" /> Yuborish
          </Button>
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
        <li
          key={i}
          className="flex flex-wrap items-center justify-between gap-2 border-b border-fog pb-2 last:border-0"
        >
          <span className="inline-flex items-center gap-2 text-label text-ink">
            <Clock3 size={14} aria-hidden="true" className="shrink-0 text-ink-400" />
            {auditActionLabel(entry.action)} · {entry.actor_name}
          </span>
          <span className="font-mono text-label tabular-nums text-ink-600">
            {formatDateTime(entry.at)}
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
        <Field label="Sabab" htmlFor="reject-reason" error={form.formState.errors.reason?.message}>
          <Textarea {...form.register("reason")} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" variant="destructive">
            Rad etish
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
