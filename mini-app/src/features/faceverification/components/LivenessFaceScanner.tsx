/**AWS Face Liveness flow. Never enabled unless the real provider is configured.*/

import {
  FaceLivenessDetectorCore,
  type AwsCredentialProvider,
} from "@aws-amplify/ui-react-liveness";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { faceApi } from "@/services/api/faceverification";
import { errorMessage } from "@/services/api/client";

interface Props {
  /**Called after AWS reported a REAL liveness decision and results were stored.*/
  onSessionComplete: (sessionId: string) => Promise<void> | void;
  label?: string;
}

export function LivenessFaceScanner({
  onSessionComplete,
  label = "Yuzni jonli tekshirish",
}: Props) {
  const [session, setSession] = useState<{ session_id: string; region: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const result = await faceApi.livenessSession();
      setSession(result);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const credentialProvider: AwsCredentialProvider = async () => {
    const creds = await faceApi.livenessCredentials(session!.session_id);
    return {
      accessKeyId: creds.access_key_id,
      secretAccessKey: creds.secret_access_key,
      sessionToken: creds.session_token,
      expiration: new Date(creds.expiration),
    };
  };

  async function onAnalysisComplete() {
    try {
      const result = await faceApi.livenessResult(session!.session_id);
      if (!result.real) {
        setError("Jonli yuz tekshiruvi muvaffaqiyatsiz. Qo‘lda tekshiruvni so‘rang.");
        setSession(null);
        return;
      }
      await onSessionComplete(session!.session_id);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSession(null);
    }
  }

  if (!session) {
    return (
      <div className="space-y-2">
        <Button type="button" className="w-full" disabled={busy} onClick={() => void start()}>
          {label}
        </Button>
        {error && (
          <p role="alert" className="text-label text-brand-600">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <FaceLivenessDetectorCore
      sessionId={session.session_id}
      region={session.region}
      config={{ credentialProvider }}
      onAnalysisComplete={async () => {
        await onAnalysisComplete();
      }}
      onError={() => {
        setError("Yuzni tekshirish amalga oshmadi. Qayta urinib ko‘ring.");
        setSession(null);
      }}
      onUserCancel={() => setSession(null)}
    />
  );
}
