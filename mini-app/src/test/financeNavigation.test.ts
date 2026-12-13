import { describe, expect, it } from "vitest";

import { itemsForRole } from "@/app/navigation";

describe("unified finance navigation", () => {
  it("exposes one finance section to manager and owner", () => {
    for (const role of ["MANAGER", "OWNER"] as const) {
      const labels = itemsForRole(role).map((item) => item.label);
      expect(labels).toContain("Moliya");
      expect(labels).not.toContain("Maosh boshqaruv");
      expect(labels).not.toContain("Ish haqi va avanslar");
      // The walkthrough's payroll module is now reachable from the navigation.
      expect(labels).toContain("Oylik hisobi");
      expect(labels).toContain("Oylik hisoblash");
      expect(labels).toContain("Maoshlar");
      expect(labels).toContain("Bonuslar");
      expect(labels).toContain("Jarimalar");
      const paths = itemsForRole(role).map((item) => item.path);
      const panel = role === "OWNER" ? "owner" : "manager";
      expect(paths).toContain(`/${panel}/finance`);
      expect(paths).toContain(`/${panel}/compensation`);
      expect(paths).toContain(`/${panel}/payroll`);
      expect(paths).toContain(`/${panel}/bonuses`);
      expect(paths).toContain(`/${panel}/penalties`);
    }
  });

  it("keeps employee salary and advance pages", () => {
    const labels = itemsForRole("EMPLOYEE").map((item) => item.label);
    expect(labels).toContain("Mening maoshim");
    expect(labels).toContain("Avanslarim");
  });
});
