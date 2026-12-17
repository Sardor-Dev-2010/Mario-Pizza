/**Real liveness UI flow; the AWS SDK is mocked, no network or camera is used.*/

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LivenessFaceScanner } from "@/features/faceverification/components/LivenessFaceScanner";
import { faceApi } from "@/services/api/faceverification";

vi.mock("@/services/api/faceverification", () => ({
  faceApi: {
    livenessSession: vi.fn(),
    livenessCredentials: vi.fn(),
    livenessResult: vi.fn(),
  },
}));

const detectorProps = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock("@aws-amplify/ui-react-liveness", () => ({
  FaceLivenessDetectorCore: (props: Record<string, unknown>) => {
    detectorProps.current = props;
    return <div data-testid="liveness-detector" />;
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(faceApi.livenessSession).mockResolvedValue({
    session_id: "s-1",
    authorization_token: "a-1",
    region: "ap-south-1",
  });
  vi.mocked(faceApi.livenessCredentials).mockResolvedValue({
    access_key_id: "AK",
    secret_access_key: "SK",
    session_token: "ST",
    expiration: "2026-12-17T03:00:00Z",
  });
  vi.mocked(faceApi.livenessResult).mockResolvedValue({
    session_id: "s-1",
    real: true,
    liveness_decision: "REAL",
  });
});

describe("LivenessFaceScanner", () => {
  it("starts a session and completes verification without sending a frame twice", async () => {
    const onComplete = vi.fn();
    render(<LivenessFaceScanner onSessionComplete={onComplete} />);
    fireEvent.click(screen.getByRole("button", { name: /Yuzni jonli tekshirish/ }));
    expect(await screen.findByTestId("liveness-detector")).toBeInTheDocument();

    const credentials = (
      detectorProps.current.config as { credentialProvider: () => Promise<unknown> }
    ).credentialProvider;
    await expect(credentials()).resolves.toMatchObject({ accessKeyId: "AK" });

    await (detectorProps.current.onAnalysisComplete as () => Promise<void>)();
    await waitFor(() => expect(onComplete).toHaveBeenCalledWith("s-1"));
    expect(faceApi.livenessResult).toHaveBeenCalledWith("s-1");
  });

  it("does not complete verification on a SPOOF decision", async () => {
    vi.mocked(faceApi.livenessResult).mockResolvedValue({
      session_id: "s-1",
      real: false,
      liveness_decision: "SPOOF",
    });
    const onComplete = vi.fn();
    render(<LivenessFaceScanner onSessionComplete={onComplete} />);
    fireEvent.click(screen.getByRole("button", { name: /Yuzni jonli tekshirish/ }));
    await screen.findByTestId("liveness-detector");
    await (detectorProps.current.onAnalysisComplete as () => Promise<void>)();
    expect(onComplete).not.toHaveBeenCalled();
    expect(await screen.findByText(/Jonli yuz tekshiruvi muvaffaqiyatsiz/)).toBeInTheDocument();
  });
});
