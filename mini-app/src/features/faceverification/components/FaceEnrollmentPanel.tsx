import { ScanFace } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/services/api/client";

function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Kadr o‘qilmadi."));
    reader.readAsDataURL(file);
  });
}

export function FaceEnrollmentPanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState("NOT_RUN");
  const [message, setMessage] = useState("Yuz namunasi hali yuklanmadi.");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const file = inputRef.current?.files?.[0];
    if (!file) {
      setMessage("Avval kadr tanlang.");
      return;
    }
    setBusy(true);
    try {
      const frame = await toBase64(file);
      const result = await api.post<{ status: string }>("/face/enrollment/", { frame });
      setStatus(result.status);
      setMessage("Yuz namunasi qabul qilindi. Kadr saqlanmadi.");
    } catch {
      setMessage("Yuz namunasi qabul qilinmadi. Rozilik matnini tekshiring.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ScanFace size={20} strokeWidth={1.75} aria-hidden="true" /> Yuz namunasi
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          aria-label="Yuz kadri"
          className="block w-full text-label"
        />
        <Button onClick={() => void submit()} disabled={busy}>
          {busy ? "Yuklanmoqda…" : "Namunani yuklash"}
        </Button>
        <p role="status" className="text-label text-ink-600">
          {message}
        </p>
        <p className="text-caption text-ink-600">Holat: {status}</p>
      </CardContent>
    </Card>
  );
}
