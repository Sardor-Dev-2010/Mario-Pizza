/** Manager recruitment create/list/update workflow. */

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ManagerRecruitmentPage } from "@/features/manager/pages/ManagerRecruitmentPage";
import { api } from "@/services/api/client";
import { useBranchStore } from "@/stores/branch";

import { authenticate, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/services/api/client", () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate({ role: "MANAGER" }, ["b-1"]);
  useBranchStore.setState({ activeBranchId: "b-1" });
  vi.mocked(api.get).mockResolvedValue({
    results: [
      {
        id: "c-1",
        full_name: "Nomzod",
        phone: "+998901111111",
        position: "Pizzachi",
        status: "NEW",
        branch: "b-1",
      },
    ],
  });
  vi.mocked(api.post).mockResolvedValue({});
  vi.mocked(api.patch).mockResolvedValue({});
});

describe("manager recruitment", () => {
  it("lists branch candidates and updates their pipeline status", async () => {
    renderWithProviders(<ManagerRecruitmentPage />, { route: "/manager/recruitment" });
    expect(await screen.findByRole("combobox", { name: "Nomzod bosqichi" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Nomzod bosqichi" }), {
      target: { value: "INTERVIEW" },
    });
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith("/recruitment/candidates/c-1/", {
        status: "INTERVIEW",
      }),
    );
  });

  it("creates a candidate for the backend-validated active branch", async () => {
    renderWithProviders(<ManagerRecruitmentPage />, { route: "/manager/recruitment" });
    fireEvent.click(await screen.findByRole("button", { name: /Nomzod qo‘shish/i }));
    fireEvent.change(screen.getByLabelText("Ism"), { target: { value: "Ali" } });
    fireEvent.change(screen.getByLabelText("Telefon"), { target: { value: "+998901234567" } });
    fireEvent.change(screen.getByLabelText("Lavozim"), { target: { value: "Ofitsiant" } });
    fireEvent.click(screen.getByRole("button", { name: "Saqlash" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        "/recruitment/candidates/",
        expect.objectContaining({
          full_name: "Ali",
          phone: "+998901234567",
          position: "Ofitsiant",
          branch: "b-1",
        }),
      ),
    );
  });
});
