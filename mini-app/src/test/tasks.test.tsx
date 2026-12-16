/**Phase 6 Module 3 — Task frontend tests.*/

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { tasksApi } from "@/features/tasks/api/tasks.api";
import { MyTasksPage } from "@/features/tasks/pages/MyTasksPage";
import { TaskDetailPage } from "@/features/tasks/pages/TaskDetailPage";
import { TaskManagementPage } from "@/features/tasks/pages/TaskManagementPage";
import { branchesApi } from "@/services/api/branches";
import { employeesApi } from "@/services/api/employees";

import { authenticate, mockUser, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/features/tasks/api/tasks.api", () => ({
  tasksApi: {
    list: vi.fn(),
    create: vi.fn(),
    detail: vi.fn(),
    update: vi.fn(),
    action: vi.fn(),
    assign: vi.fn(),
    reassign: vi.fn(),
    assignments: vi.fn(),
    checklist: vi.fn(),
    addChecklist: vi.fn(),
    completeChecklist: vi.fn(),
    comments: vi.fn(),
    addComment: vi.fn(),
    history: vi.fn(),
    myTasks: vi.fn(),
    myTaskDetail: vi.fn(),
    dashboard: vi.fn(),
    report: vi.fn(),
  },
}));
vi.mock("@/services/api/branches", () => ({
  branchesApi: { list: vi.fn(), detail: vi.fn(), geofences: vi.fn(), policies: vi.fn() },
}));
vi.mock("@/services/api/employees", () => ({
  employeesApi: { list: vi.fn(), detail: vi.fn(), update: vi.fn() },
}));
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useParams: () => ({ taskId: "task-1" }) };
});

const taskRow = {
  id: "task-1",
  title: "Clean kitchen",
  branch: "b-1",
  branch_name: "Toshkent",
  category: "CLEANING",
  priority: "HIGH" as const,
  status: "IN_PROGRESS" as const,
  start_at: "2026-12-06T09:00:00Z",
  due_at: "2026-12-07T18:00:00Z",
  completed_at: null,
  assignee_count: 1,
  created_at: "2026-12-06T08:00:00Z",
  updated_at: "2026-12-06T08:00:00Z",
};
const detail = {
  ...taskRow,
  description: "Deep clean",
  rejection_reason: "",
  verified_by: null,
  verified_at: null,
  assignments: [
    {
      id: "a-1",
      task: "task-1",
      employee: mockUser.id,
      employee_name: "Test Xodim",
      assigned_by: "m-1",
      assigned_at: "2026-12-06T08:00:00Z",
      accepted_at: null,
      submitted_at: null,
      completed_at: null,
      status: "ASSIGNED",
    },
  ],
  checklist: [
    {
      id: "c-1",
      task: "task-1",
      title: "Mop floor",
      description: "",
      position: 0,
      is_required: true,
      created_by: "m-1",
      created_at: "2026-12-06T08:00:00Z",
      updated_at: "2026-12-06T08:00:00Z",
      completed: false,
    },
  ],
  comments: [],
};
const paginated = <T,>(results: T[]) => ({
  count: results.length,
  next: null,
  previous: null,
  results,
});

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate({ ...mockUser, role: "MANAGER" });
  vi.mocked(branchesApi.list).mockResolvedValue([
    { id: "b-1", name: "Toshkent", timezone: "Asia/Tashkent", address: "", is_active: true },
  ] as never);
  vi.mocked(employeesApi.list).mockResolvedValue(paginated([mockUser]) as never);
  vi.mocked(tasksApi.list).mockResolvedValue(paginated([taskRow]) as never);
  vi.mocked(tasksApi.myTasks).mockResolvedValue(paginated([taskRow]) as never);
  vi.mocked(tasksApi.detail).mockResolvedValue(detail as never);
  vi.mocked(tasksApi.dashboard).mockResolvedValue({
    total: 1,
    open: 0,
    in_progress: 1,
    submitted: 0,
    completed: 0,
    overdue: 0,
  } as never);
  vi.mocked(tasksApi.history).mockResolvedValue([] as never);
  vi.mocked(tasksApi.action).mockResolvedValue(detail as never);
  vi.mocked(tasksApi.completeChecklist).mockResolvedValue({
    id: "p-1",
    completed_at: "2026-12-06T10:00:00Z",
  } as never);
  vi.mocked(tasksApi.addComment).mockResolvedValue({} as never);
});

describe("task pages", () => {
  it("renders My Tasks with filters", async () => {
    renderWithProviders(<MyTasksPage />);
    expect((await screen.findAllByText("Clean kitchen")).length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Qidirish")).toBeInTheDocument();
    expect(screen.getByLabelText("Holat")).toBeInTheDocument();
  });

  it("requests all assigned tasks by default so new OPEN tasks stay visible", async () => {
    renderWithProviders(<MyTasksPage />);
    await screen.findAllByText("Clean kitchen");
    expect(tasksApi.myTasks).toHaveBeenCalledWith({});
  });

  it("renders manager dashboard and task table", async () => {
    renderWithProviders(<TaskManagementPage />);
    expect(await screen.findByText("Jami vazifalar")).toBeInTheDocument();
    expect((await screen.findAllByText("Clean kitchen")).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Yangi vazifa" })).toBeInTheDocument();
  });

  it("starts a new task with the first branch selected and resets after close", async () => {
    renderWithProviders(<TaskManagementPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Yangi vazifa" }));
    const dialog = await screen.findByRole("dialog", { name: "Yangi vazifa" });
    expect(within(dialog).getByLabelText("Filial")).toHaveValue("b-1");

    fireEvent.change(within(dialog).getByLabelText("Nomi"), { target: { value: "Draft" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Bekor qilish" }));
    fireEvent.click(screen.getByRole("button", { name: "Yangi vazifa" }));

    expect(within(dialog).getByLabelText("Nomi")).toHaveValue("");
  });

  it("shows empty state when no tasks", async () => {
    vi.mocked(tasksApi.myTasks).mockResolvedValue(paginated([]) as never);
    renderWithProviders(<MyTasksPage />);
    expect(await screen.findByText(/Vazifa yo‘q/)).toBeInTheDocument();
  });

  it("renders task detail with checklist and comments for manager", async () => {
    renderWithProviders(<TaskDetailPage />);
    expect(await screen.findByText("Mop floor")).toBeInTheDocument();
    expect(screen.getByText("Tekshiruv ro‘yxati")).toBeInTheDocument();
    expect(screen.getByText("Izohlar")).toBeInTheDocument();
  });

  it("completes a checklist item", async () => {
    renderWithProviders(<TaskDetailPage />);
    const button = await screen.findByRole("button", { name: "Bajarildi" });
    fireEvent.click(button);
    await waitFor(() => expect(tasksApi.completeChecklist).toHaveBeenCalledWith("task-1", "c-1"));
  });

  it("does not send a duplicate submit request while pending", async () => {
    let resolveAction: (value: unknown) => void = () => {};
    vi.mocked(tasksApi.action).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAction = resolve;
        }) as never,
    );
    renderWithProviders(<TaskDetailPage />);
    const button = await screen.findByRole("button", { name: "Tekshirishga yuborish" });
    fireEvent.click(button);
    await waitFor(() => expect(button).toBeDisabled());
    fireEvent.click(button);
    expect(tasksApi.action).toHaveBeenCalledTimes(1);
    resolveAction(detail);
  });

  it("submits a comment", async () => {
    renderWithProviders(<TaskDetailPage />);
    const input = await screen.findByLabelText("Izoh");
    fireEvent.change(input, { target: { value: "Bajarildi" } });
    fireEvent.click(screen.getByRole("button", { name: "Yuborish" }));
    await waitFor(() => expect(tasksApi.addComment).toHaveBeenCalledWith("task-1", "Bajarildi"));
  });

  it("hides manager actions from employees", async () => {
    authenticate({ ...mockUser, role: "EMPLOYEE" });
    renderWithProviders(<TaskDetailPage />);
    await screen.findByText("Mop floor");
    expect(screen.queryByRole("button", { name: "Tasdiqlash" })).not.toBeInTheDocument();
  });
});
