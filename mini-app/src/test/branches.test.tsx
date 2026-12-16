/**Branch detail must never crash when an API deployment omits a collection.*/

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BranchesPage } from "@/features/branches/pages/BranchesPage";
import { branchesApi } from "@/services/api/branches";

import { authenticate, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/services/api/branches", () => ({
  branchesApi: {
    list: vi.fn(),
    detail: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    geofences: vi.fn(),
    policies: vi.fn(),
    createGeofence: vi.fn(),
    updateGeofence: vi.fn(),
    createPolicy: vi.fn(),
  },
}));

const BRANCH = {
  id: "b-1",
  name: "Markaziy",
  timezone: "Asia/Tashkent",
  address: "Toshkent",
  is_active: true,
  employee_count: 3,
  geofence_count: 1,
};

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate({ role: "EMPLOYEE" }, ["b-1"]);
  vi.mocked(branchesApi.list).mockResolvedValue([BRANCH] as never);
});

describe("branch detail", () => {
  it("renders safely when policies and geofences are missing", async () => {
    // Older deployments returned neither key; indexing [0] used to crash the page.
    vi.mocked(branchesApi.detail).mockResolvedValue({
      ...BRANCH,
      created_at: "",
      updated_at: "",
    } as never);
    renderWithProviders(<BranchesPage />, { route: "/employee/branches" });
    const [view] = await screen.findAllByRole("button", { name: "Ko‘rish" });
    fireEvent.click(view);
    expect(await screen.findByText("Siyosat belgilanmagan.")).toBeInTheDocument();
    expect(screen.getByText("Geofens yo‘q.")).toBeInTheDocument();
  });

  it("shows the active attendance policy and geofences", async () => {
    vi.mocked(branchesApi.detail).mockResolvedValue({
      ...BRANCH,
      created_at: "",
      updated_at: "",
      geofences: [
        {
          id: "g-1",
          name: "Asosiy",
          latitude: "41.3111",
          longitude: "69.2401",
          radius_meters: 50,
          is_active: true,
        },
      ],
      policies: [
        {
          id: "p-1",
          grace_period_minutes: 10,
          require_gps: true,
          max_gps_accuracy_meters: 100,
          effective_from: "2026-12-01T00:00:00Z",
          effective_to: null,
          is_active: true,
        },
      ],
    } as never);
    renderWithProviders(<BranchesPage />, { route: "/employee/branches" });
    const [view] = await screen.findAllByRole("button", { name: "Ko‘rish" });
    fireEvent.click(view);
    expect(
      await screen.findByText("Kechikish 10 daqiqa · GPS: talab qilinadi"),
    ).toBeInTheDocument();
    expect(screen.getByText("Asosiy")).toBeInTheDocument();
  });
});

describe("branch creation visibility", () => {
  it("hides the create action from employees", async () => {
    renderWithProviders(<BranchesPage />, { route: "/employee/branches" });
    await screen.findAllByText("Markaziy");
    expect(screen.queryByRole("button", { name: /Yangi filial/ })).not.toBeInTheDocument();
  });

  it("hides the create action from managers (OWNER-only backend)", async () => {
    authenticate({ role: "MANAGER" }, ["b-1"]);
    renderWithProviders(<BranchesPage />, { route: "/manager/branches" });
    await screen.findAllByText("Markaziy");
    expect(screen.queryByRole("button", { name: /Yangi filial/ })).not.toBeInTheDocument();
  });

  it("shows the create action to owners", async () => {
    authenticate({ role: "OWNER" }, ["b-1"]);
    renderWithProviders(<BranchesPage />, { route: "/owner/branches" });
    await screen.findAllByText("Markaziy");
    expect(screen.getByRole("button", { name: /Yangi filial/ })).toBeInTheDocument();
  });
});

describe("branch settings writes", () => {
  beforeEach(() => {
    vi.mocked(branchesApi.detail).mockResolvedValue({
      ...BRANCH,
      created_at: "",
      updated_at: "",
      geofences: [],
      policies: [],
    } as never);
  });

  const openDetail = async () => {
    renderWithProviders(<BranchesPage />, { route: "/manager/branches" });
    const [view] = await screen.findAllByRole("button", { name: "Ko‘rish" });
    fireEvent.click(view);
    await screen.findByText("Geofens yo‘q.");
  };

  it("lets a manager create a geofence for the opened branch", async () => {
    authenticate({ role: "MANAGER" }, ["b-1"]);
    vi.mocked(branchesApi.createGeofence).mockResolvedValue({} as never);
    await openDetail();
    fireEvent.click(screen.getByRole("button", { name: /Qo‘shish/ }));
    fireEvent.change(screen.getByLabelText(/^Nomi/), { target: { value: "Asosiy bino" } });
    fireEvent.change(screen.getByLabelText(/Kenglik/), { target: { value: "41.311081" } });
    fireEvent.change(screen.getByLabelText(/Uzunlik/), { target: { value: "69.240562" } });
    fireEvent.change(screen.getByLabelText(/Radius/), { target: { value: "80" } });
    fireEvent.click(screen.getByRole("button", { name: "Saqlash" }));
    await waitFor(() =>
      expect(branchesApi.createGeofence).toHaveBeenCalledWith("b-1", {
        name: "Asosiy bino",
        latitude: "41.311081",
        longitude: "69.240562",
        radius_meters: 80,
      }),
    );
  });

  it("lets a manager publish a new attendance policy version", async () => {
    authenticate({ role: "MANAGER" }, ["b-1"]);
    vi.mocked(branchesApi.createPolicy).mockResolvedValue({} as never);
    await openDetail();
    fireEvent.click(screen.getByRole("button", { name: /Yangilash/ }));
    fireEvent.change(screen.getByLabelText(/Kechikish/), { target: { value: "15" } });
    fireEvent.change(screen.getByLabelText(/Maksimal GPS xatolik/), {
      target: { value: "150" },
    });
    fireEvent.click(screen.getByRole("switch", { name: "GPS talab qilinsin" }));
    fireEvent.click(screen.getByRole("button", { name: "Saqlash" }));
    await waitFor(() =>
      expect(branchesApi.createPolicy).toHaveBeenCalledWith("b-1", {
        grace_period_minutes: 15,
        require_gps: false,
        max_gps_accuracy_meters: 150,
      }),
    );
  });

  it("hides branch settings writes from employees", async () => {
    authenticate({ role: "EMPLOYEE" }, ["b-1"]);
    await openDetail();
    expect(screen.queryByRole("button", { name: /Qo‘shish/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Yangilash/ })).not.toBeInTheDocument();
  });
});
