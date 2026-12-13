import { describe, expect, it } from "vitest";

import { itemsForRole } from "@/app/navigation";
import { compensationTabs } from "@/features/compensation/components/compensationTabs";

describe("unified finance navigation", () => {
  it("exposes one payroll module entry to manager and owner", () => {
    for (const role of ["MANAGER", "OWNER"] as const) {
      const labels = itemsForRole(role).map((item) => item.label);
      // Finance lives as a tab inside the payroll hub, not as its own sidebar entry.
      expect(labels).toContain("Oylik");
      // Sub-pages are tabs inside the module, not separate sidebar entries.
      expect(labels).not.toContain("Oylik hisoblash");
      expect(labels).not.toContain("Maoshlar");
      expect(labels).not.toContain("Bonuslar");
      expect(labels).not.toContain("Jarimalar");
      const paths = itemsForRole(role).map((item) => item.path);
      const panel = role === "OWNER" ? "owner" : "manager";
      expect(paths).toContain(`/${panel}/compensation`);
      expect(paths).not.toContain(`/${panel}/payroll`);
      expect(paths).not.toContain(`/${panel}/finance`);
    }
  });

  it("keeps every payroll sub-page reachable from the module tabs", () => {
    for (const role of ["MANAGER", "OWNER"] as const) {
      const tabs = compensationTabs(role).map((tab) => tab.path);
      const panel = role === "OWNER" ? "owner" : "manager";
      expect(tabs).toContain(`/${panel}/compensation`);
      expect(tabs).toContain(`/${panel}/payroll`);
      expect(tabs).toContain(`/${panel}/compensation/salaries`);
      expect(tabs).toContain(`/${panel}/bonuses`);
      expect(tabs).toContain(`/${panel}/penalties`);
      expect(tabs).toContain(`/${panel}/finance`);
      expect(tabs.includes(`/${panel}/analytics/compensation`)).toBe(role === "OWNER");
    }
  });

  it("keeps employee salary and advance pages", () => {
    const labels = itemsForRole("EMPLOYEE").map((item) => item.label);
    expect(labels).toContain("Mening maoshim");
    expect(labels).toContain("Avanslarim");
  });
});
