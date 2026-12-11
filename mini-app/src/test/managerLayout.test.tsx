/**Regression: ManagerHeader must handle paginated branch responses (no crash).*/

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ManagerLayout } from "@/app/layouts/ManagerLayout";
import { branchesApi } from "@/services/api/branches";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";

import { authenticate, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/services/api/branches", () => ({
  branchesApi: {
    list: vi.fn(),
    detail: vi.fn(),
    geofences: vi.fn(),
    policies: vi.fn(),
  },
}));

function LocationProbe() {
  return <output data-testid="location">{useLocation().pathname}</output>;
}

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate({ role: "MANAGER" }, ["b-1"]);
  useBranchStore.setState({ activeBranchId: "b-1" });
  vi.mocked(branchesApi.list).mockResolvedValue({
    count: 1,
    results: [
      { id: "b-1", name: "Test Filial", timezone: "Asia/Tashkent", address: "", is_active: true },
    ],
  } as never);
});

describe("manager layout", () => {
  it("renders branch name from paginated response", async () => {
    renderWithProviders(<ManagerLayout />, { route: "/manager/dashboard" });
    expect(await screen.findByText("Test Filial")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: /Manager menyusi/i })).toBeInTheDocument();
  });

  it("opens the Manager notification center from the header", async () => {
    renderWithProviders(
      <>
        <ManagerLayout />
        <LocationProbe />
      </>,
      { route: "/manager/dashboard" },
    );
    await screen.findByText("Test Filial");
    fireEvent.click(screen.getByRole("button", { name: "Bildirishnomalar" }));
    expect(screen.getByTestId("location")).toHaveTextContent("/manager/notifications");
  });

  it("logs out from the mobile drawer", async () => {
    renderWithProviders(
      <>
        <ManagerLayout />
        <LocationProbe />
      </>,
      { route: "/manager/dashboard" },
    );
    await screen.findByText("Test Filial");
    fireEvent.click(screen.getByRole("button", { name: "Menyuni ochish" }));
    const drawer = screen.getByRole("dialog", { name: /Manager menyusi/i });
    fireEvent.click(within(drawer).getByRole("button", { name: "Chiqish" }));
    await waitFor(() => expect(useAuthStore.getState().status).toBe("unauthenticated"));
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/login"));
  });
});
