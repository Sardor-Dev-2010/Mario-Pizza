/**Employee permission request card: validation and payload. */

import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExcuseRequestCard } from "@/features/attendance/components/ExcuseRequestCard";
import {
  useCancelExcuse,
  useCreateExcuse,
  useExcuseRequests,
} from "@/features/attendance/hooks/useAttendance";

import { renderWithProviders, resetStores } from "./helpers";

vi.mock("@/features/attendance/hooks/useAttendance", () => ({
  useExcuseRequests: vi.fn(),
  useCreateExcuse: vi.fn(),
  useCancelExcuse: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  vi.mocked(useExcuseRequests).mockReturnValue({
    data: { results: [] },
    isLoading: false,
  } as never);
  vi.mocked(useCancelExcuse).mockReturnValue({ mutate: vi.fn(), isPending: false } as never);
});

describe("ExcuseRequestCard", () => {
  it("submits a valid request payload", () => {
    const mutate = vi.fn();
    vi.mocked(useCreateExcuse).mockReturnValue({ mutate, isPending: false } as never);
    renderWithProviders(<ExcuseRequestCard branchId="b-1" />);

    fireEvent.change(screen.getByLabelText("Daqiqa"), { target: { value: "15" } });
    fireEvent.change(screen.getByLabelText("Sabab"), { target: { value: "Tirbandlik" } });
    fireEvent.click(screen.getByRole("button", { name: "So‘rov yuborish" }));

    expect(mutate).toHaveBeenCalledTimes(1);
    const [payload] = mutate.mock.calls[0];
    expect(payload).toMatchObject({ branch_id: "b-1", minutes: 15, reason: "Tirbandlik" });
    expect(payload.work_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("rejects out-of-range minutes without calling the API", () => {
    const mutate = vi.fn();
    vi.mocked(useCreateExcuse).mockReturnValue({ mutate, isPending: false } as never);
    renderWithProviders(<ExcuseRequestCard branchId="b-1" />);

    fireEvent.change(screen.getByLabelText("Daqiqa"), { target: { value: "0" } });
    fireEvent.change(screen.getByLabelText("Sabab"), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "So‘rov yuborish" }));

    expect(mutate).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("1 dan 240");
  });
});
