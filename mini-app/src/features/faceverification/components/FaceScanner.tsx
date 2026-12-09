/**Employee-controlled camera scanner. Frames stay in memory and are sent only on explicit capture.*/

import { ScanFace } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

interface Props {
  label: string;
  onFrame: (frame: string) => Promise<void> | void;
}

function cameraErrorMessage(error: unknown): string {
  if (error instanceof DOMException && error.name === "NotAllowedError") {
    return "Kameraga ruxsati berilmagan. Brauzer sozlamalarini tekshiring yoki qo‘lda tekshiruvni so‘rang.";
  }
  return "Kamerani ochib bo‘lmadi. Qayta urinib ko‘ring yoki qo‘lda tekshiruvni so‘rang.";
}

export function FaceScanner({ label, onFrame }: Props) {
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  async function startCamera() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Kamerani ochib bo‘lmadi. Qo‘lda tekshiruvni so‘rang.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setActive(true);
    } catch (cameraError) {
      stopCamera();
      setError(cameraErrorMessage(cameraError));
    }
  }

  async function capture() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    setBusy(true);
    setError(null);
    let frame: string;
    try {
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas unavailable");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      frame = canvas.toDataURL("image/jpeg", 0.85).split(",")[1] ?? "";
      if (!frame) throw new Error("Empty frame");
    } catch (captureError) {
      stopCamera();
      setError(cameraErrorMessage(captureError));
      setBusy(false);
      return;
    }

    stopCamera();
    try {
      await onFrame(frame);
    } catch {
      setError(
        "Yuz tekshiruvi amalga oshmadi. Qayta urinib ko‘ring yoki qo‘lda tekshiruvni so‘rang.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <video
        ref={videoRef}
        aria-label="Yuz kamera ko‘rinishi"
        className={active ? "w-full rounded-input bg-mist" : "hidden"}
        autoPlay
        muted
        playsInline
      />
      <canvas ref={canvasRef} hidden />
      {active ? (
        <Button type="button" className="w-full" disabled={busy} onClick={() => void capture()}>
          <ScanFace size={18} aria-hidden="true" /> {busy ? "Tekshirilmoqda…" : "Kadrni olish"}
        </Button>
      ) : (
        <Button type="button" className="w-full" disabled={busy} onClick={() => void startCamera()}>
          <ScanFace size={18} aria-hidden="true" /> {label}
        </Button>
      )}
      <p className="text-caption text-ink-600">
        Faqat siz tugmani bosgandan keyin bitta kadr yuboriladi. Kadr brauzer xotirasida emas,
        serverga faqat tekshiruv uchun yuboriladi; saqlanmaydi.
      </p>
      {error && (
        <p role="alert" className="text-label text-brand-600">
          {error}
        </p>
      )}
    </div>
  );
}
