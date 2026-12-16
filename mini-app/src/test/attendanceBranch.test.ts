/**H7: selected branch vs. active attendance session branch resolution.*/

import { describe, expect, it } from "vitest";

import { resolveAttendanceBranch } from "@/features/attendance/hooks/useAttendance";

const summary = (overrides: Record<string, unknown> = {}) =>
  ({ record_id: null, branch_id: "b-1", status: "PENDING", ...overrides }) as never;

describe("resolveAttendanceBranch", () => {
  it("uses the selected branch when there is no summary yet", () => {
    expect(resolveAttendanceBranch(undefined, "b-2")).toBe("b-2");
  });

  it("prefers the selected branch for a fresh check-in", () => {
    expect(resolveAttendanceBranch(summary(), "b-2")).toBe("b-2");
  });

  it("keeps the session branch while attendance is open", () => {
    expect(resolveAttendanceBranch(summary({ record_id: "a-1", status: "OPEN" }), "b-2")).toBe(
      "b-1",
    );
  });

  it("allows the selected branch after a closed session", () => {
    expect(resolveAttendanceBranch(summary({ record_id: "a-1", status: "CLOSED" }), "b-2")).toBe(
      "b-2",
    );
  });

  it("falls back to the summary branch when nothing is selected", () => {
    expect(resolveAttendanceBranch(summary(), null)).toBe("b-1");
  });
});
