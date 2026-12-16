/**Consent document is formatted text and technical statuses are human-readable.*/

import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FaceEnrollmentPage } from "@/features/faceverification/pages/FaceEnrollmentPage";
import { faceApi } from "@/services/api/faceverification";

import { authenticate, renderWithProviders, resetStores } from "./helpers";

vi.mock("@/services/api/faceverification", () => ({
  faceApi: {
    getConsent: vi.fn(),
    grantConsent: vi.fn(),
    refuseOrWithdrawConsent: vi.fn(),
    enroll: vi.fn(),
    getEnrollment: vi.fn(),
  },
}));

const CONSENT = {
  consent_status: "NOT_GRANTED",
  consent_active: false,
  consent_text:
    "# MARIO PIZZA WORKTIME\n\n## 1. Maqsad\n\n**Hujjat holati:** loyiha\n\n- birinchi band\n- ikkinchi band",
  consent_version: "",
  deletion_explanation: "Kadr saqlanmaydi.",
  retention_text: "",
  manual_fallback: "Qo‘lda tekshiruv so‘rash mumkin.",
  refusal_text: "",
};

beforeEach(() => {
  vi.clearAllMocks();
  resetStores();
  authenticate({ role: "EMPLOYEE" });
  vi.mocked(faceApi.getConsent).mockResolvedValue(CONSENT as never);
  vi.mocked(faceApi.getEnrollment).mockResolvedValue({
    status: "NOT_RUN",
    enrolled_at: null,
    revoked_at: null,
    has_template: false,
  } as never);
});

describe("face consent document", () => {
  it("renders the consent document as formatted text, not raw Markdown", async () => {
    renderWithProviders(<FaceEnrollmentPage />, { route: "/employee/face" });
    const doc = await screen.findByLabelText("Biometrik rozilik matni");
    expect(
      await within(doc).findByRole("heading", { name: "MARIO PIZZA WORKTIME" }),
    ).toBeInTheDocument();
    expect(within(doc).getByRole("heading", { name: "1. Maqsad" })).toBeInTheDocument();
    expect(within(doc).getByText("Hujjat holati:")).toBeInTheDocument();
    expect(doc.textContent).not.toContain("##");
    expect(doc.textContent).not.toContain("**");
  });

  it("shows a human-readable status instead of NOT_RUN", async () => {
    renderWithProviders(<FaceEnrollmentPage />, { route: "/employee/face" });
    expect(await screen.findByText("Holat: Tekshirilmagan")).toBeInTheDocument();
    expect(screen.queryByText(/NOT_RUN/)).not.toBeInTheDocument();
  });

  it("loads an existing enrollment status instead of assuming NOT_RUN", async () => {
    vi.mocked(faceApi.getEnrollment).mockResolvedValue({
      status: "VERIFIED",
      enrolled_at: "2026-12-01T10:00:00Z",
      revoked_at: null,
      has_template: true,
    } as never);
    renderWithProviders(<FaceEnrollmentPage />, { route: "/employee/face" });
    expect(await screen.findByText("Holat: Tasdiqlangan")).toBeInTheDocument();
    expect(await screen.findByText("Yuz namunasi avval yuklangan.")).toBeInTheDocument();
  });
});
