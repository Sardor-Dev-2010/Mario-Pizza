import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OwnerRecruitmentPage } from "@/features/owner/pages/OwnerRecruitmentPage";
import { api } from "@/services/api/client";

import { authenticate, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/services/api/client", () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));

describe("owner recruitment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetStores();
    authenticate({ role: "OWNER" });
    vi.mocked(api.get).mockResolvedValue({
      results: [
        {
          id: "c-1",
          full_name: "Nomzod Ali",
          phone: "+998901111111",
          position: "Pizzachi",
          status: "NEW",
          branch: "b-1",
        },
      ],
    });
  });

  it("shows the real candidate API for the owner", async () => {
    renderWithProviders(<OwnerRecruitmentPage />, { route: "/owner/recruitment" });
    expect(await screen.findByText(/Nomzod Ali/i)).toBeTruthy();
  });

  it("offers conversion only for HIRED candidates that are not converted yet", async () => {
    vi.mocked(api.get).mockResolvedValue({
      results: [
        {
          id: "c-1",
          full_name: "Tayyor Nomzod",
          phone: "+998901111111",
          position: "Pizzachi",
          status: "HIRED",
          branch: "b-1",
        },
        {
          id: "c-2",
          full_name: "Allaqachon Xodim",
          phone: "+998902222222",
          position: "Oshpaz",
          status: "HIRED",
          branch: "b-1",
          converted_employee: "e-1",
        },
      ],
    });
    renderWithProviders(<OwnerRecruitmentPage />, { route: "/owner/recruitment" });
    expect(await screen.findByRole("button", { name: /Xodimga o‘tkazish/ })).toBeInTheDocument();
    expect(screen.getByText("Xodim yaratilgan")).toBeInTheDocument();
  });
});
