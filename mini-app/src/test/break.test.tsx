/** Phase 5.3: manager break UI tests. */

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BreakControl } from "@/features/attendance/components/BreakControl";
import { useBreakActions } from "@/features/attendance/hooks/useAttendance";
import { attendanceApi } from "@/services/api/attendance";

import { authenticate, renderWithProviders, resetStores, mockUser } from "./helpers";

vi.mock("@/services/api/attendance", () => ({
  attendanceApi: { record: vi.fn() },
}));

vi.mock("@/features/attendance/hooks/useAttendance", () => ({
  attendanceKeys: { record: (id: string) => ["attendance", "record", id] },
  useBreakActions: vi.fn(),
}));

const record = {
  id: "a-1",
  employee: "e-1",
  branch: "b-1",
  shift: null,
  work_date: "2026-12-05",
  status: "OPEN",
  idempotency_key: "k",
  created_at: "2026-12-05T09:00:00Z",
  updated_at: "2026-12-05T09:00:00Z",
  events: [],
  breaks: [],
};

const startMutate = vi.fn();
const endMutate = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  vi.mocked(attendanceApi.record).mockResolvedValue(record as never);
  vi.mocked(useBreakActions).mockReturnValue({
    start: { mutateAsync: startMutate, isPending: false },
    end: { mutateAsync: endMutate, isPending: false },
  } as unknown as ReturnType<typeof useBreakActions>);
});

describe("manager break control", () => {
  it("is hidden from employees", () => {
    authenticate({ ...mockUser, role: "EMPLOYEE" });
    renderWithProviders(<BreakControl attendanceId="a-1" />);
    expect(screen.queryByRole("button", { name: /Tanaffus boshlash/i })).not.toBeInTheDocument();
  });

  it("lets a manager start a paid break after confirmation", async () => {
    authenticate({ ...mockUser, role: "MANAGER" });
    renderWithProviders(<BreakControl attendanceId="a-1" />);
    fireEvent.click(await screen.findByRole("button", { name: /Tanaffus boshlash/i }));
    const dialog = await screen.findByRole("dialog");
    const checkbox = dialog.querySelector("#break-paid") as HTMLInputElement;
    fireEvent.click(checkbox);
    fireEvent.click(dialog.querySelector("button.bg-indigo") as HTMLButtonElement);
    await waitFor(() =>
      expect(startMutate).toHaveBeenCalledWith(
        expect.objectContaining({ id: "a-1", isPaid: true }),
      ),
    );
  });

  it("shows an active break and an end action", async () => {
    authenticate({ ...mockUser, role: "MANAGER" });
    vi.mocked(attendanceApi.record).mockResolvedValue({
      ...record,
      breaks: [
        {
          id: "br-1",
          attendance: "a-1",
          start_at: "2026-12-05T11:00:00Z",
          end_at: null,
          is_paid: false,
          recorded_by: "m-1",
          notes: "",
          created_at: "2026-12-05T11:00:00Z",
          updated_at: "2026-12-05T11:00:00Z",
        },
      ],
    } as never);
    renderWithProviders(<BreakControl attendanceId="a-1" />);
    expect(await screen.findByText(/Tanaffus davom etmoqda/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Tanaffusni tugatish/i }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(dialog.querySelector("button.bg-indigo") as HTMLButtonElement);
    await waitFor(() =>
      expect(endMutate).toHaveBeenCalledWith(expect.objectContaining({ id: "a-1" })),
    );
  });
});
