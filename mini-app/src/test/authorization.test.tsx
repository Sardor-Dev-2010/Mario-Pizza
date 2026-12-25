/** Stage 18: role-based navigation and branch selection tests. */

import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { Route, Routes } from "react-router-dom";

import { itemsForRole } from "@/app/navigation";
import { AuthGuard } from "@/app/guards/AuthGuard";
import { useBranchStore } from "@/stores/branch";
import type { UserRole } from "@/types/api";

import { authenticate, renderWithProviders, resetStores } from "./helpers";

beforeEach(() => resetStores());

describe("role-based navigation", () => {
  it.each([
    ["EMPLOYEE", ["Bosh sahifa", "Smenalar", "Unumdorlik", "Bildirishnomalar"]],
    ["MANAGER", ["Asosiy", "Xodimlar ro'yxati", "Hisobotlar", "Rekruting"]],
    [
      "OWNER",
      [
        "Xodimlar ro'yxati",
        "Menejerlar ro'yxati",
        "Ruxsatlar",
        "Arxiv",
        "Smenalar",
        "Bo'limlar",
        "Monitoring",
        "Jonli kuzatuv",
        "Filiallar",
        "Qo'shimcha sozlamalar",
      ],
    ],
  ] as [UserRole, string[]][])("builds the %s menu", (role, expected) => {
    const labels = itemsForRole(role).map((item) => item.label);
    for (const label of expected) expect(labels).toContain(label);
  });

  it("keeps exactly the reference number of panel entries", () => {
    expect(itemsForRole("OWNER")).toHaveLength(12);
    expect(itemsForRole("MANAGER")).toHaveLength(14);
  });

  it("does not expose management routes to employees", () => {
    const labels = itemsForRole("EMPLOYEE").map((item) => item.label);
    expect(labels).not.toContain("Tasdiqlash");
    expect(labels).not.toContain("Xodimlar");
    expect(labels).not.toContain("Hisobotlar");
  });

  it("redirects unauthenticated users to login", () => {
    renderWithProviders(
      <Routes>
        <Route element={<AuthGuard />}>
          <Route path="/" element={<p>maxfiy</p>} />
        </Route>
        <Route path="/login" element={<p>kirish sahifasi</p>} />
      </Routes>,
    );
    expect(screen.getByText("kirish sahifasi")).toBeInTheDocument();
    expect(screen.queryByText("maxfiy")).not.toBeInTheDocument();
  });

  it("redirects an employee away from a manager-only route", () => {
    authenticate({}, ["b-1"]);
    renderWithProviders(
      <Routes>
        <Route element={<AuthGuard roles={["MANAGER"]} />}>
          <Route path="/approvals" element={<p>navbat</p>} />
        </Route>
        <Route path="/" element={<p>bosh sahifa</p>} />
      </Routes>,
      { route: "/approvals" },
    );
    expect(screen.getByText("bosh sahifa")).toBeInTheDocument();
    expect(screen.queryByText("navbat")).not.toBeInTheDocument();
  });

  it("shows an access-pending screen when no branch membership exists", () => {
    authenticate({}, []);
    renderWithProviders(
      <Routes>
        <Route element={<AuthGuard />}>
          <Route path="/" element={<p>sahifa</p>} />
        </Route>
      </Routes>,
    );
    expect(screen.getByText(/Filialga biriktirilmagan/)).toBeInTheDocument();
  });

  it("resets an invalid active branch to an authorized one", () => {
    useBranchStore.setState({ activeBranchId: "stale-branch" });
    const { syncWithMemberships } = useBranchStore.getState();
    syncWithMemberships(["valid-1", "valid-2"]);
    expect(useBranchStore.getState().activeBranchId).toBe("valid-1");
  });

  it("keeps a valid active branch selected", () => {
    useBranchStore.setState({ activeBranchId: "valid-2" });
    const { syncWithMemberships } = useBranchStore.getState();
    syncWithMemberships(["valid-1", "valid-2"]);
    expect(useBranchStore.getState().activeBranchId).toBe("valid-2");
  });
});
