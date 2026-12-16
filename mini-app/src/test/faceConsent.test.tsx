import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FaceEnrollmentPanel } from "@/features/faceverification/components/FaceEnrollmentPanel";
import { faceApi, type BiometricConsent } from "@/services/api/faceverification";

import { renderWithProviders, resetStores } from "./helpers";

vi.mock("@/services/api/faceverification", () => ({
  faceApi: {
    getConsent: vi.fn(),
    grantConsent: vi.fn(),
    refuseOrWithdrawConsent: vi.fn(),
    enroll: vi.fn(),
    getEnrollment: vi.fn(),
  },
}));

const baseConsent: BiometricConsent = {
  employee_id: "employee-1",
  consent_version: "",
  consent_status: "NOT_GIVEN",
  consent_text_hash: "",
  consented_at: null,
  withdrawn_at: null,
  consent_method: "",
  created_at: null,
  updated_at: null,
  consent_active: false,
  has_template: false,
  consent_text: "Alohida biometrik rozilik matni. Saqlash va o‘chirish shartlari.",
  retention_text: "3 kalendar kun; huquqiy tekshiruv kutilmoqda.",
  refusal_text: "Rozilikni qaytarib olish va muqobil tartib.",
  manual_fallback: "Vakolatli menejer qo‘lda tekshiruvni amalga oshiradi.",
  deletion_explanation: "Biometrik shablonni o‘chirish; davomat va maosh saqlanadi.",
};

describe("biometric consent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetStores();
    vi.mocked(faceApi.getConsent).mockResolvedValue(baseConsent);
  });

  it("shows source text, an unchecked checkbox, retention/deletion, refusal and manual fallback", async () => {
    renderWithProviders(<FaceEnrollmentPanel />, { route: "/employee/face" });

    expect(await screen.findByText(/Alohida biometrik rozilik matni/i)).toBeInTheDocument();
    expect(screen.getByText(/3 kalendar kun/i)).toBeInTheDocument();
    expect(screen.getByText(/davomat va maosh saqlanadi/i)).toBeInTheDocument();
    expect(screen.getByText(/Rozilikni qaytarib olish tartibi/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Rozilik bermayman/i })).toBeTruthy();
    expect(screen.getByText(/Vakolatli menejer/i)).toBeInTheDocument();

    const checkbox = screen.getByRole("checkbox");
    expect(checkbox).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Rozilik beraman" })).toBeDisabled();
    expect(screen.getByLabelText("Yuz kadri")).toBeDisabled();
  });

  it("requires explicit checkbox confirmation before granting consent", async () => {
    vi.mocked(faceApi.grantConsent).mockResolvedValue({
      ...baseConsent,
      consent_status: "GRANTED",
      consent_active: true,
      consent_version: "version-1",
      consent_text_hash: "version-1",
      consented_at: "2026-12-09T00:00:00Z",
      consent_method: "ELECTRONIC",
    });
    renderWithProviders(<FaceEnrollmentPanel />);

    const checkbox = await screen.findByRole("checkbox");
    const grant = screen.getByRole("button", { name: "Rozilik beraman" });
    expect(grant).toBeDisabled();
    fireEvent.click(checkbox);
    expect(grant).toBeEnabled();
    fireEvent.click(grant);

    await waitFor(() => expect(faceApi.grantConsent).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/version-1/i)).toBeInTheDocument();
  });

  it("offers refusal and withdrawal which stops biometric processing", async () => {
    vi.mocked(faceApi.refuseOrWithdrawConsent).mockResolvedValue({
      ...baseConsent,
      consent_status: "WITHDRAWN",
      withdrawn_at: "2026-12-09T00:00:00Z",
      consent_active: false,
      has_template: false,
    });
    renderWithProviders(<FaceEnrollmentPanel />);

    fireEvent.click(await screen.findByRole("button", { name: /Rozilik bermayman/i }));

    await waitFor(() => expect(faceApi.refuseOrWithdrawConsent).toHaveBeenCalledTimes(1));
    expect(
      await screen.findByText(/Qo‘lda tekshiruv tartibini so‘rash mumkin/i),
    ).toBeInTheDocument();
  });
});
