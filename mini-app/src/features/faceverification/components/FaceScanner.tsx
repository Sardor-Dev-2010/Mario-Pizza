/**Employee-controlled camera scanner. Frames stay in memory and are sent only on explicit capture.*/

import { Camera, ScanFace } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { errorMessage } from "@/services/api/client";

interface Props {
  label: string;
  onFrame: (frame: string) => Promise<void> | void;
}

function cameraErrorMessage(error: unknown): string {
  if (error instanceof DOMException && error.name === "NotAllowedError") {
    return "Kameraga ruxsat berilmagan. Brauzer sozlamalarini tekshiring yoki quyidagi “Kameradan rasm olish”dan foydalaning.";
  }
  if (error instanceof DOMException && error.name === "NotFoundError") {
    return "Kamera topilmadi. Quyidagi “Kameradan rasm olish”dan foydalaning.";
  }
  return "Kamerani ochib bo‘lmadi. Qayta urinib ko‘ring yoki “Kameradan rasm olish”dan foydalaning.";
}

/**Object-URL image loader: supported in every WebView that can show an <img>. */
function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image load failed"));
    };
    image.src = url;
  });
}

/**JPEG payload without the data-URL prefix; the API expects base64 only.*/
function jpegPayload(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL("image/jpeg", 0.85).split(",")[1] ?? "";
}

export function FaceScanner({ label, onFrame }: Props) {
  const [active, setActive] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const busyRef = useRef(false);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
    setReady(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  // readyState is polled instead of trusting one event: some WebViews never
  // fire loadeddata even though frames are painted.
  useEffect(() => {
    if (!active || ready) return;
    const poll = window.setInterval(() => {
      const video = videoRef.current;
      if (video && video.readyState >= 2 && video.videoWidth > 0) {
        setReady(true);
        setSlow(false);
      }
    }, 300);
    return () => window.clearInterval(poll);
  }, [active, ready]);

  useEffect(() => {
    if (!active || ready) {
      setSlow(false);
      return;
    }
    const timer = window.setTimeout(() => setSlow(true), 6000);
    return () => window.clearTimeout(timer);
  }, [active, ready]);

  async function startCamera() {
    if (busyRef.current) return;
    setError(null);
    setReady(false);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Bu qurilmada jonli kamera mavjud emas. “Kameradan rasm olish”dan foydalaning.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stopCamera();
        return;
      }
      video.srcObject = stream;
      setActive(true);
      // A rejected play() is not fatal: the poll above decides whether frames
      // actually arrive, and the slow-camera notice covers the rest.
      await video.play().catch(() => undefined);
    } catch (cameraError) {
      stopCamera();
      setError(cameraErrorMessage(cameraError));
    }
  }

  /**One shared path for a captured photo and a file-input photo.*/
  async function sendCanvas(canvas: HTMLCanvasElement) {
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const frame = jpegPayload(canvas);
      if (!frame) throw new Error("Empty frame");
      await onFrame(frame);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function capture() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || busyRef.current) return;

    const context = canvas.getContext("2d");
    if (!context) {
      setError(cameraErrorMessage(new Error("Canvas unavailable")));
      return;
    }
    const rawWidth = video.videoWidth || 640;
    const rawHeight = video.videoHeight || 480;
    const scale = Math.min(1, 960 / Math.max(rawWidth, rawHeight));
    canvas.width = Math.max(1, Math.round(rawWidth * scale));
    canvas.height = Math.max(1, Math.round(rawHeight * scale));
    try {
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
    } catch (captureError) {
      stopCamera();
      setError(cameraErrorMessage(captureError));
      return;
    }
    stopCamera();
    await sendCanvas(canvas);
  }

  async function sendPhoto(file: File | undefined) {
    const canvas = canvasRef.current;
    if (!file || !canvas || busyRef.current) return;
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Faqat rasm fayli (JPG/PNG) tanlang.");
      return;
    }
    try {
      const image = await loadImage(file);
      // Cap to 1024px: phone photos are several megapixels and the API body
      // limit rejects oversized frames; extra pixels do not improve detection.
      const scale = Math.min(1, 1024 / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas unavailable");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
    } catch {
      setError("Rasmni o‘qib bo‘lmadi. JPG yoki PNG rasm tanlab ko‘ring.");
      return;
    }
    await sendCanvas(canvas);
  }

  return (
    <div className="space-y-3">
      <div className={active ? "relative overflow-hidden rounded-input bg-ink" : "hidden"}>
        <video
          ref={videoRef}
          aria-label="Yuz kamera ko‘rinishi"
          className="aspect-[4/3] w-full scale-x-[-1] object-cover"
          autoPlay
          muted
          playsInline
          onLoadedData={() => setReady(true)}
        />
        {active && (
          <>
            {/* Decorative aiming frame + sweep: pure CSS, no layout cost. */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-6">
              <div className="face-scan-frame absolute inset-0 rounded-[18px]" />
              <div className="face-scan-line absolute inset-x-2 h-0.5 rounded-pill bg-cornflower shadow-[0_0_12px_2px_rgba(124,116,240,0.65)]" />
            </div>
            <p className="absolute inset-x-0 bottom-3 text-center text-caption font-semibold text-white">
              {ready ? "Yuzingizni ramka ichiga joylang" : "Kamera ochilmoqda…"}
            </p>
          </>
        )}
      </div>
      <canvas ref={canvasRef} hidden />
      {active ? (
        <Button
          type="button"
          className="w-full"
          disabled={busy || !ready}
          onClick={() => void capture()}
        >
          <ScanFace size={18} aria-hidden="true" />{" "}
          {busy ? "Tekshirilmoqda…" : ready ? "Kadrni olish" : "Kamera tayyorlanmoqda…"}
        </Button>
      ) : (
        <Button type="button" className="w-full" disabled={busy} onClick={() => void startCamera()}>
          <ScanFace size={18} aria-hidden="true" /> {busy ? "Tekshirilmoqda…" : label}
        </Button>
      )}

      {active && slow && !ready && (
        <div
          className="space-y-2 rounded-input border border-late bg-late-bg p-3 text-label text-late"
          role="alert"
        >
          <p>
            Kamera ko‘rinishi kelmayapti. Kamerani qayta ochib ko‘ring yoki quyidagi “Kameradan rasm
            olish”dan foydalaning.
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              stopCamera();
              void startCamera();
            }}
          >
            Kamerani qayta ochish
          </Button>
        </div>
      )}

      {/* iOS Telegram WebView often cannot stream the camera; the native
          photo picker still opens the front camera on the same device. */}
      <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-label font-semibold text-indigo">
        <Camera size={18} aria-hidden="true" />
        Kameradan rasm olish
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="user"
          className="sr-only"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void sendPhoto(file);
          }}
        />
      </label>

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
