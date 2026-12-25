/**Role architecture frontend tests: panels, redirects, navigation and cache isolation.*/

import { beforeEach, describe, expect, it, vi } from "vitest";

import { isManagerRole, isOwnerRole, type UserRole } from "@/types/api";
import { panelForRole } from "@/app/guards/panel";
import { itemsForRole, navSectionsForRole } from "@/app/navigation";
import { queryClient } from "@/app/providers/queryClient";
import { analyticsApi } from "@/features/analytics/api/analytics.api";
import { useAuthStore } from "@/stores/auth";

import { authenticate, mockUser, resetStores } from "./helpers";

vi.mock("@/features/analytics/api/analytics.api", () => ({
  analyticsApi: {
    overview: vi.fn(),
    workforce: vi.fn(),
    branches: vi.fn(),
    compensation: vi.fn(),
    tasks: vi.fn(),
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  queryClient.clear();
  vi.mocked(analyticsApi.overview).mockResolvedValue({
    employees: 3,
    active_employees: 2,
    attendance_records: 5,
    approval_rate: 80,
    tasks: 4,
    completion_rate: 50,
    overdue_tasks: 1,
    date_from: "2026-12-01",
    date_to: "2026-12-06",
  } as never);
  vi.mocked(analyticsApi.workforce).mockResolvedValue({
    total_employees: 3,
    active_employees: 2,
    inactive_employees: 1,
    active_memberships: 3,
    new_hires: 1,
    by_employment_status: [],
    departures: null,
    date_from: "2026-12-01",
    date_to: "2026-12-06",
  } as never);
  vi.mocked(analyticsApi.branches).mockResolvedValue([
    { branch_id: "b-1", branch_name: "Toshkent", employees: 2, attendance_records: 5, tasks: 4 },
  ] as never);
  vi.mocked(analyticsApi.compensation).mockResolvedValue({
    period_status_rows: [],
    employees: 2,
    gross: "100",
    net: "90",
    bonuses: "10",
    deductions: "5",
    date_from: "2026-12-01",
    date_to: "2026-12-06",
  } as never);
  vi.mocked(analyticsApi.tasks).mockResolvedValue({
    status_rows: [],
    completion_rate: 50,
    on_time_rate: 40,
    overdue_tasks: 1,
    average_completion: null,
    eligible_definition: "x",
    date_from: "2026-12-01",
    date_to: "2026-12-06",
  } as never);
});

describe("role model", () => {
  it.each([
    ["OWNER", true, true, "owner"],
    ["MANAGER", false, true, "manager"],
    ["EMPLOYEE", false, false, "employee"],
  ] as [UserRole, boolean, boolean, string][])("maps %s role", (role, owner, manager, panel) => {
    expect(isOwnerRole(role)).toBe(owner);
    expect(isManagerRole(role)).toBe(manager);
    expect(panelForRole(role)).toBe(panel);
  });
});

describe("role navigation", () => {
  it("prefixes navigation paths by panel", () => {
    const ownerPaths = itemsForRole("OWNER").map((item) => item.path);
    expect(ownerPaths).toContain("/owner/dashboard");
    expect(ownerPaths).toContain("/owner/employees");
    const managerPaths = itemsForRole("MANAGER").map((item) => item.path);
    expect(managerPaths).toContain("/manager/attendance");
    const employeePaths = itemsForRole("EMPLOYEE").map((item) => item.path);
    expect(employeePaths).toContain("/employee/tasks/my");
    expect(employeePaths).not.toContain("/employee/employees");
  });

  it("groups the employee menu by daily use without touching admin menus", () => {
    const groups = navSectionsForRole("EMPLOYEE");
    expect(groups.map((group) => group.section)).toEqual([
      "Asosiy",
      "Ish vaqtim",
      "Mening ishlarim",
      "Moliya va so‘rovlar",
      "Profil",
    ]);
    expect(groups.find((g) => g.section === "Ish vaqtim")?.items.map((i) => i.label)).toEqual([
      "Smenalarim",
      "Yuz tekshiruvi",
    ]);
    expect(groups.find((g) => g.section === "Mening ishlarim")?.items.map((i) => i.label)).toEqual([
      "Vazifalarim",
    ]);
    expect(
      groups.find((g) => g.section === "Moliya va so‘rovlar")?.items.map((i) => i.label),
    ).toEqual(["Maoshim", "Avanslarim", "Dam olishlarim", "Ruxsat so‘rash", "Bildirishnomalar"]);
    expect(groups.find((g) => g.section === "Profil")?.items.map((i) => i.label)).toEqual([
      "Shaxsiy ma’lumotlar",
    ]);
    // Admin panels follow the reference screenshots: one flat entry per section.
    const ownerSections = navSectionsForRole("OWNER").map((g) => g.section);
    expect(ownerSections).toEqual([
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
    expect(ownerSections).not.toContain("Ish vaqtim");
    expect(ownerSections).not.toContain("Moliya va so‘rovlar");
    expect(navSectionsForRole("MANAGER")).toHaveLength(14);
    expect(navSectionsForRole("EMPLOYEE")).toHaveLength(5);
  });
});

describe("cache isolation", () => {
  it("clears user-specific query cache on logout", async () => {
    queryClient.setQueryData(["analytics", "overview", "old"], { employees: 999 });
    authenticate({ ...mockUser, role: "OWNER" });
    await useAuthStore.getState().logout();
    expect(queryClient.getQueryData(["analytics", "overview", "old"])).toBeUndefined();
    expect(useAuthStore.getState().status).toBe("unauthenticated");
  });
});
