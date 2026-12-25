/**The visible date must be dd.mm.yyyy regardless of the browser locale.*/

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Input } from "@/components/ui/input";

describe("date input", () => {
  it("shows the value as dd.mm.yyyy while keeping the native input", () => {
    render(<Input type="date" aria-label="Sana" value="2026-12-20" onChange={() => undefined} />);
    expect(screen.getByText("20.12.2026")).toBeInTheDocument();
    expect(screen.getByLabelText("Sana")).toHaveValue("2026-12-20");
  });

  it("shows a pattern hint when empty and forwards changes", () => {
    const onChange = vi.fn();
    render(<Input type="date" aria-label="Sana" value="" onChange={onChange} />);
    expect(screen.getByText("kk.oo.yyyy")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Sana"), { target: { value: "2026-12-01" } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
