import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FaceEnrollmentPage } from "@/features/faceverification/pages/FaceEnrollmentPage";
import { resetStores, renderWithProviders } from "./helpers";

vi.mock("@/services/api/client", () => ({
  api: { post: vi.fn(), get: vi.fn() },
}));

describe("face enrollment", () => {
  beforeEach(() => resetStores());

  it("shows the consent-gated form without storing a frame locally", () => {
    renderWithProviders(<FaceEnrollmentPage />, { route: "/employee/face" });
    expect(screen.getByRole("heading", { name: "Yuz tekshiruvi" })).toBeTruthy();
    expect(screen.getByLabelText("Yuz kadri")).toBeTruthy();
    expect(globalThis.localStorage?.getItem("faceFrame") ?? null).toBeNull();
    expect(globalThis.sessionStorage?.getItem("faceFrame") ?? null).toBeNull();
  });
});
