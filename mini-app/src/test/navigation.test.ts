import { describe, expect, it } from "vitest";

import { activeNavPath, itemsForRole } from "@/app/navigation";

const ownerItems = itemsForRole("OWNER");

describe("activeNavPath", () => {
  it("prefers the longest matching route so only one link is current", () => {
    expect(activeNavPath("/owner/employees/abc", ownerItems)).toBe("/owner/employees");
    expect(activeNavPath("/owner/branches/b1/geofences", ownerItems)).toBe("/owner/branches");
  });

  it("keeps a detail page on its list entry", () => {
    expect(activeNavPath("/owner/employees/abc", ownerItems)).toBe("/owner/employees");
    expect(activeNavPath("/owner/reports/abc", ownerItems)).toBe("/owner/reports");
  });

  it("returns null outside the panel", () => {
    expect(activeNavPath("/login", ownerItems)).toBeNull();
  });
});
