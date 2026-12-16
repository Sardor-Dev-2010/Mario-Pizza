import { describe, expect, it } from "vitest";

import { itemsForRole } from "@/app/navigation";

describe("unified finance navigation", () => {
  it("exposes every payroll page to manager and owner as sidebar entries", () => {
    for (const role of ["MANAGER", "OWNER"] as const) {
      const labels = itemsForRole(role).map((item) => item.label);
      const paths = itemsForRole(role).map((item) => item.path);
      const panel = role === "OWNER" ? "owner" : "manager";
      for (const label of [
        "Oylik",
        "Oylik hisoblash",
        "Maoshlar",
        "Bonuslar",
        "Jarimalar",
        "Moliya",
      ]) {
        expect(labels).toContain(label);
      }
      for (const path of [
        "/compensation",
        "/payroll",
        "/compensation/salaries",
        "/bonuses",
        "/penalties",
        "/finance",
        "/analytics/advances",
      ]) {
        expect(paths).toContain(`/${panel}${path}`);
      }
      // Compensation analytics is owner-only, matching its route guard.
      expect(paths.includes(`/${panel}/analytics/compensation`)).toBe(role === "OWNER");
    }
  });

  it("keeps employee salary and advance pages", () => {
    const labels = itemsForRole("EMPLOYEE").map((item) => item.label);
    expect(labels).toContain("Mening maoshim");
    expect(labels).toContain("Avanslarim");
  });

  it("exposes the owner-only manager directory and creation route", () => {
    const ownerLabels = itemsForRole("OWNER").map((item) => item.label);
    expect(ownerLabels).toContain("Menejerlar");
    expect(itemsForRole("OWNER").map((item) => item.path)).toContain("/owner/managers");
    expect(itemsForRole("MANAGER").map((item) => item.path)).not.toContain("/manager/managers");
  });
});
