/**Phase 1 DataTable upgrades: loading shape, caption and mobile column priority.*/

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DataTable, type Column } from "@/components/data-display";

interface Row {
  id: string;
  name: string;
  secret: string;
}

const rows: Row[] = [
  { id: "1", name: "A", secret: "S1" },
  { id: "2", name: "B", secret: "S2" },
];

const columns: Column<Row>[] = [
  { key: "name", header: "Nomi", cell: (row) => row.name },
  { key: "secret", header: "Maxfiy", cell: (row) => row.secret, hideOnMobile: true },
];

describe("DataTable", () => {
  it("shows a stable skeleton while loading", () => {
    render(<DataTable columns={columns} rows={[]} loading />);

    expect(screen.getByRole("status", { name: "Jadval yuklanmoqda" })).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("names the table and hides marked columns in the mobile card view", () => {
    render(<DataTable columns={columns} rows={rows} caption="Xodimlar ro‘yxati" />);

    expect(screen.getByRole("table", { name: "Xodimlar ro‘yxati" })).toBeInTheDocument();
    // Desktop table renders the value once; the stacked card view skips hideOnMobile.
    expect(screen.getAllByText("S1")).toHaveLength(1);
    // The primary column stays in both views.
    expect(screen.getAllByText("A")).toHaveLength(2);
  });
});
