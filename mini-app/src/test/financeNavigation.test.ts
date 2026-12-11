import { describe, expect, it } from "vitest";

import { itemsForRole } from "@/app/navigation";

describe("unified finance navigation", () => {
  it("exposes one finance section to manager and owner", () => {
    for (const role of ["MANAGER", "OWNER"] as const) {
      const labels = itemsForRole(role).map((item) => item.label);
      expect(labels).toContain("Moliya");
      expect(labels).not.toContain("Maosh boshqaruv");
      expect(labels).not.toContain("Ish haqi va avanslar");
      expect(labels).not.toContain("Bonuslar");
      expect(labels).not.toContain("Jarimalar");
      const paths = itemsForRole(role).map((item) => item.path);
      expect(paths).toContain(`/${role === "OWNER" ? "owner" : "manager"}/finance`);
    }
  });

  it("keeps employee salary and advance pages", () => {
    const labels = itemsForRole("EMPLOYEE").map((item) => item.label);
    expect(labels).toContain("Mening maoshim");
    expect(labels).toContain("Avanslarim");
  });
});
