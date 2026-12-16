import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";

import { PayrollPeriodTable } from "@/features/compensation/components/CompensationComponents";
import type { PayrollPeriodRow } from "@/features/compensation/types";

import { authenticate, renderWithProviders, resetStores } from "./helpers";

const row = (createdBy: string): PayrollPeriodRow => ({
  id: "period-1",
  branch: "branch-1",
  branch_name: "Markaziy filial",
  period_start: "2026-12-01",
  period_end: "2026-12-07",
  status: "PENDING_APPROVAL",
  currency: "UZS",
  created_by: createdBy,
  approved_by: null,
  approved_at: null,
  closed_at: null,
  record_count: 3,
});

const renderTable = (rows: PayrollPeriodRow[]) =>
  renderWithProviders(
    <PayrollPeriodTable rows={rows} canManage canClose onSelect={vi.fn()} onAction={vi.fn()} />,
  );

describe("payroll approval explanation (BD-001)", () => {
  beforeEach(() => {
    resetStores();
  });

  it("explains the creator restriction instead of offering a dead action", () => {
    authenticate({ id: "user-1", role: "OWNER" });
    renderTable([row("user-1")]);
    expect(screen.getAllByText(/biznes egasi yoki shu filial menejeri/).length).toBeGreaterThan(0);
    expect(screen.queryAllByRole("button", { name: "Tasdiqlash" })).toHaveLength(0);
  });

  it("recalculates a reopened draft only after confirmation", async () => {
    authenticate({ id: "user-1", role: "OWNER" });
    const action = vi.fn();
    renderWithProviders(
      <PayrollPeriodTable
        rows={[{ ...row("user-1"), status: "DRAFT" }]}
        canManage
        canClose
        onSelect={vi.fn()}
        onAction={action}
      />,
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Qayta hisoblash" })[0]);
    expect(action).not.toHaveBeenCalled();
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Qayta hisoblash" }),
    );
    expect(action).toHaveBeenCalledWith("period-1", "calculate", { force: true });
  });

  it("keeps the approve action for a different administrator", () => {
    authenticate({ id: "user-2", role: "OWNER" });
    renderTable([row("user-1")]);
    expect(screen.getAllByRole("button", { name: "Tasdiqlash" }).length).toBeGreaterThan(0);
    expect(screen.queryAllByText(/biznes egasi yoki shu filial menejeri/)).toHaveLength(0);
  });
});
