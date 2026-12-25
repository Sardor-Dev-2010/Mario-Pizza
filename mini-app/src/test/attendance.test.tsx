/** Stage 18: attendance GPS, check-in/out and approval UI tests. */

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AttendanceHistory } from "@/features/attendance/components/AttendanceHistory";
import { CheckInPanel } from "@/features/attendance/components/CheckInPanel";
import { faceApi } from "@/services/api/faceverification";
import {
  useAttendanceRecords,
  useCheckIn,
  useCheckOut,
} from "@/features/attendance/hooks/useAttendance";

import { renderWithProviders } from "./helpers";

const locate = vi.fn();
const geoMock = vi.hoisted(() => ({
  coordinates: { latitude: 41.2995, longitude: 69.2401, accuracy: 25 } as {
    latitude: number;
    longitude: number;
    accuracy: number;
  } | null,
}));

vi.mock("@/hooks", () => ({
  useGeolocation: () => ({
    status: "ready",
    coordinates: geoMock.coordinates,
    error: null,
    locate,
  }),
  asRows: (data: unknown) => {
    if (Array.isArray(data)) return data;
    if (data && typeof data === "object" && "results" in data) {
      return (data as { results: unknown[] }).results;
    }
    return [];
  },
}));

vi.mock("@/features/attendance/hooks/useAttendance", () => ({
  attendanceKeys: { record: (id: string) => ["attendance", "record", id] },
  useAttendanceSummary: vi.fn(),
  useAttendanceRecords: vi.fn(),
  usePendingEvents: vi.fn(),
  useCheckIn: vi.fn(),
  useCheckOut: vi.fn(),
  useDecision: vi.fn(),
  useBreakActions: vi.fn(),
}));

vi.mock("@/services/api/faceverification", () => ({
  faceApi: {
    getConsent: vi.fn().mockResolvedValue({ consent_status: "NOT_GIVEN", consent_active: false }),
    getEnrollment: vi.fn().mockResolvedValue({ status: "NOT_ENROLLED", has_template: false }),
    verify: vi.fn().mockResolvedValue({ status: "VERIFIED", reason: "" }),
  },
}));

vi.mock("@/features/faceverification/components/FaceScanner", () => ({
  FaceScanner: ({ label, onFrame }: { label: string; onFrame: (frame: string) => void }) => (
    <button type="button" onClick={() => void onFrame("employee-frame")}>
      {label}
    </button>
  ),
}));

beforeEach(() => {
  vi.clearAllMocks();
  geoMock.coordinates = { latitude: 41.2995, longitude: 69.2401, accuracy: 25 };
  locate.mockResolvedValue({ latitude: 41.2995, longitude: 69.2401, accuracy: 25 });
  vi.mocked(useCheckIn).mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
  } as unknown as ReturnType<typeof useCheckIn>);
  vi.mocked(useCheckOut).mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
  } as unknown as ReturnType<typeof useCheckOut>);
});

describe("check-in panel", () => {
  it("submits check-in immediately with GPS so work starts without manager approval", async () => {
    const mutateAsync = vi.fn().mockResolvedValue({ event: { id: "event-1" } });
    vi.mocked(useCheckIn).mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useCheckIn>);
    renderWithProviders(
      <CheckInPanel mode="in" branchId="b-1" attendanceId={null} branchName="Toshkent" />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Keldim/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        branch_id: "b-1",
        latitude: 41.2995,
        longitude: 69.2401,
        gps_accuracy_meters: 25,
      }),
    );
    expect(await screen.findByText(/Ish boshlandi/i)).toBeInTheDocument();
  });

  it("rounds raw GPS precision to the backend's six decimals", async () => {
    const mutateAsync = vi.fn().mockResolvedValue({ event: { id: "event-1" } });
    vi.mocked(useCheckIn).mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useCheckIn>);
    locate.mockResolvedValue({
      latitude: 41.3401091234,
      longitude: 69.3239819876,
      accuracy: 12.7,
    });
    renderWithProviders(
      <CheckInPanel mode="in" branchId="b-1" attendanceId={null} branchName="Toshkent" />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Keldim/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        latitude: 41.340109,
        longitude: 69.323982,
        gps_accuracy_meters: 13,
      }),
    );
  });

  it("offers face verification alongside GPS when the employee is enrolled", async () => {
    vi.mocked(faceApi.getConsent).mockResolvedValue({
      consent_status: "GRANTED",
      consent_active: true,
    } as never);
    vi.mocked(faceApi.getEnrollment).mockResolvedValue({
      status: "VERIFIED",
      has_template: true,
    } as never);
    const mutateAsync = vi.fn().mockResolvedValue({ event: { id: "event-9" } });
    vi.mocked(useCheckIn).mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useCheckIn>);
    vi.mocked(faceApi.verify).mockResolvedValue({
      status: "INCONCLUSIVE",
      reason: "Yuz mos kelmadi.",
    } as never);

    renderWithProviders(
      <CheckInPanel mode="in" branchId="b-1" attendanceId={null} branchName="Toshkent" />,
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    fireEvent.click(screen.getByRole("button", { name: /Keldim/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    const scan = await screen.findByRole("button", { name: "Yuzni skanerlash" });
    fireEvent.click(scan);
    await waitFor(() => expect(faceApi.verify).toHaveBeenCalledWith("event-9", "employee-frame"));
    expect(await screen.findByText("Yuz mos kelmadi.")).toBeInTheDocument();
  });

  it("disables submission while a mutation is pending", () => {
    vi.mocked(useCheckIn).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: true,
    } as unknown as ReturnType<typeof useCheckIn>);
    renderWithProviders(<CheckInPanel mode="in" branchId="b-1" attendanceId={null} />);
    expect(screen.getByRole("button", { name: /Keldim/i })).toBeDisabled();
  });

  it("keeps a manual check-in rejection inside the check-in component", async () => {
    const mutateAsync = vi.fn().mockRejectedValue(new Error("network"));
    vi.mocked(useCheckIn).mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useCheckIn>);
    renderWithProviders(<CheckInPanel mode="in" branchId="b-1" attendanceId={null} />);

    fireEvent.click(screen.getByRole("button", { name: /Keldim/i }));

    expect(await screen.findByText(/Kelish yozuvi yuborilmadi/i)).toBeInTheDocument();
  });

  it("shows a location-review state for out-of-geofence checks and blocks resubmission", () => {
    renderWithProviders(<CheckInPanel mode="in" branchId="b-1" attendanceId={null} pending />);
    expect(screen.getAllByText(/Joylashuv tekshirilmoqda/i).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Joylashuv tekshirilmoqda/i })).toBeDisabled();
  });

  it("paginates attendance history without a period filter", async () => {
    vi.mocked(useAttendanceRecords).mockReturnValue({
      data: {
        count: 25,
        next: "http://api/?page=2",
        previous: null,
        results: [
          { id: "r-1", work_date: "2026-12-01", branch_name: "Toshkent", status: "CLOSED" },
        ],
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as never);
    renderWithProviders(<AttendanceHistory />);

    fireEvent.click(screen.getByRole("button", { name: "Keyingi sahifa" }));

    await waitFor(() =>
      expect(useAttendanceRecords).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })),
    );
  });

  it("uses the check-out endpoint with rounded GPS for an open session", async () => {
    const mutateAsync = vi.fn().mockResolvedValue({});
    vi.mocked(useCheckOut).mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useCheckOut>);
    geoMock.coordinates = {
      latitude: 41.3401091234,
      longitude: 69.3239819876,
      accuracy: 25,
    };
    renderWithProviders(<CheckInPanel mode="out" branchId="b-1" attendanceId="a-1" />);
    fireEvent.click(screen.getByRole("button", { name: /Ketdim/i }));
    await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /^Yuborish$/i }));
    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          attendance_id: "a-1",
          latitude: 41.340109,
          longitude: 69.323982,
        }),
      ),
    );
  });
});
