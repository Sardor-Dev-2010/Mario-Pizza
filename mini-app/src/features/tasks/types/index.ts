/**Task frontend types.*/

export type TaskStatus =
  "DRAFT" | "OPEN" | "IN_PROGRESS" | "SUBMITTED" | "COMPLETED" | "REJECTED" | "CANCELLED";
export type TaskPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export interface TaskRow {
  id: string;
  title: string;
  branch: string;
  branch_name: string;
  category: string;
  priority: TaskPriority;
  status: TaskStatus;
  start_at: string;
  due_at: string;
  completed_at: string | null;
  assignee_count: number;
  created_at: string;
  updated_at: string;
}

export interface TaskAssignment {
  id: string;
  task: string;
  employee: string;
  employee_name: string;
  assigned_by: string;
  assigned_at: string;
  accepted_at: string | null;
  submitted_at: string | null;
  completed_at: string | null;
  status: string;
}

export interface ChecklistItem {
  id: string;
  task: string;
  title: string;
  description: string;
  position: number;
  is_required: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  completed: boolean;
}

export interface TaskComment {
  id: string;
  task: string;
  author: string;
  author_name: string;
  message: string;
  created_at: string;
  updated_at: string;
}

export interface TaskDetail extends TaskRow {
  description: string;
  rejection_reason: string;
  verified_by: string | null;
  verified_at: string | null;
  assignments: TaskAssignment[];
  checklist: ChecklistItem[];
  comments: TaskComment[];
}

export interface TaskDashboard {
  total: number;
  open: number;
  in_progress: number;
  submitted: number;
  completed: number;
  overdue: number;
}

export interface TaskHistoryEntry {
  at: string;
  action: string;
  payload: Record<string, unknown>;
  actor_name: string;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
