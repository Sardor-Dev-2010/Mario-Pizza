/**M7: finance rows are paginated instead of being silently truncated.*/

import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { compensationApi } from "@/features/compensation/api/compensation.api";
import { FinancePage } from "@/features/finance/pages/FinancePage";
import { advancesApi } from "@/services/api/advances";

import { authenticate, mockUser, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/features/compensation/api/compensation.api", () => ({
  compensationApi: { records: vi.fn(), adjustments: vi.fn() },
}));
vi.mock("@/services/api/advances", () => ({ advancesApi: { list: vi.fn() } }));
vi.mock("@/services/api/finance", () => ({
  financeApi: { downloadXlsx: vi.fn(), sendToTelegram: vi.fn() },
}));

const payrollRow = (index: number) => ({
  id: `p-${index}`,
  employee_name: `Xodim ${index}`,
  net_amount: "1000",
  currency: "UZS",
  calculated_at: "2026-12-01T10:00:00Z",
  status: "APPROVED",
});

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate({ ...mockUser, role: "OWNER" });
  vi.mocked(compensationApi.records).mockResolvedValue({
    count: 30,
    next: null,
    previous: null,
    results: Array.from({ length: 30 }, (_, index) => payrollRow(index)),
  } as never);
  vi.mocked(compensationApi.adjustments).mockResolvedValue({
    count: 0,
    next: null,
    previous: null,
    results: [],
  } as never);
  vi.mocked(advancesApi.list).mockResolvedValue({
    count: 0,
    next: null,
    previous: null,
    results: [],
  } as never);
});

describe("finance history", () => {
  it("paginates merged rows instead of dropping everything after the first page", async () => {
    renderWithProviders(<FinancePage />);
    expect((await screen.findAllByText("Xodim 0")).length).toBeGreaterThan(0);
    expect(screen.getByText("1 / 2")).toBeInTheDocument();
    expect(screen.queryByText("Xodim 25")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Keyingi" }));

    expect((await screen.findAllByText("Xodim 25")).length).toBeGreaterThan(0);
  });
});
