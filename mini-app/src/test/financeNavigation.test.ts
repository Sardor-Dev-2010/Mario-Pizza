import { describe, expect, it } from "vitest";

import { itemsForRole } from "@/app/navigation";

/**Reference screenshots define the panel navigation; finance modules remain
 * reachable by URL but are intentionally not sidebar entries.*/
describe("reference panel navigation", () => {
  it("uses exactly the OWNER entries from image 1", () => {
    const labels = itemsForRole("OWNER").map((item) => item.label);
    expect(labels).toEqual([
      "Asosiy",
      "Xodimlar ro'yxati",
      "Menejerlar ro'yxati",
      "Ruxsatlar",
      "Arxiv",
      "Smenalar",
      "Tasdiqlashlar",
      "Bo'limlar",
      "Monitoring",
      "Jonli kuzatuv",
      "Filiallar",
      "Qo'shimcha sozlamalar",
    ]);
    expect(labels).not.toContain("Moliya");
  });

  it("uses exactly the MANAGER entries from image 2", () => {
    const labels = itemsForRole("MANAGER").map((item) => item.label);
    expect(labels).toEqual([
      "Asosiy",
      "Xodimlar ro'yxati",
      "Hisobotlar",
      "Menejerlar",
      "Ish smenalari",
      "Ruxsat so'rovlari",
      "Lavozimlar",
      "Xodimlar davomati",
      "Tasdiqlashlar",
      "Arxiv",
      "Monitoring",
      "Filiallar",
      "Rekruting",
      "Sozlamalar",
    ]);
  });

  it("keeps employee salary and advance pages", () => {
    const labels = itemsForRole("EMPLOYEE").map((item) => item.label);
    expect(labels).toContain("Mening maoshim");
    expect(labels).toContain("Avanslarim");
  });

  it("exposes the owner-only manager directory and the manager admin list", () => {
    expect(itemsForRole("OWNER").map((item) => item.path)).toContain("/owner/managers");
    expect(itemsForRole("MANAGER").map((item) => item.path)).toContain("/manager/admins");
    expect(itemsForRole("MANAGER").map((item) => item.path)).not.toContain("/manager/managers");
  });
});
