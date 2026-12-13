import { describe, expect, it } from "vitest";

import { activeNavPath, itemsForRole } from "@/app/navigation";

const ownerItems = itemsForRole("OWNER");

describe("activeNavPath", () => {
  it("prefers the longest matching route so only one link is current", () => {
    expect(activeNavPath("/owner/analytics/workforce", ownerItems)).toBe(
      "/owner/analytics/workforce",
    );
    expect(activeNavPath("/owner/analytics", ownerItems)).toBe("/owner/analytics");
  });

  it("keeps a detail page on its list entry", () => {
    expect(activeNavPath("/owner/employees/abc", ownerItems)).toBe("/owner/employees");
    expect(activeNavPath("/owner/compensation/payroll/p1", ownerItems)).toBe("/owner/compensation");
  });

  it("returns null outside the panel", () => {
    expect(activeNavPath("/login", ownerItems)).toBeNull();
  });
});
