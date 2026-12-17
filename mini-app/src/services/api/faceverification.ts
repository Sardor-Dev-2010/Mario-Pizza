/**Biometric consent, enrollment and verification API. Frames are write-only.*/

import { api } from "./client";
import { endpoints } from "./endpoints";

export type BiometricConsentStatus = "NOT_GIVEN" | "GRANTED" | "WITHDRAWN";

export interface BiometricConsent {
  employee_id: string;
  consent_version: string;
  consent_status: BiometricConsentStatus;
  consent_text_hash: string;
  consented_at: string | null;
  withdrawn_at: string | null;
  consent_method: string;
  created_at: string | null;
  updated_at: string | null;
  consent_active: boolean;
  has_template: boolean;
  consent_text: string;
  retention_text: string;
  refusal_text: string;
  manual_fallback: string;
  deletion_explanation: string;
}

export interface FaceEnrollmentStatus {
  status: string;
  enrolled_at: string | null;
  revoked_at: string | null;
  has_template: boolean;
}

export interface FaceVerificationStatus {
  status: string;
  liveness_status: string;
  reason: string;
  created_at: string;
}

export interface LivenessSession {
  session_id: string;
  authorization_token: string;
  region: string;
}

export interface LivenessCredentials {
  access_key_id: string;
  secret_access_key: string;
  session_token: string;
  expiration: string;
}

export interface LivenessResult {
  session_id: string;
  real: boolean;
  liveness_decision: string;
}

export const faceApi = {
  getConsent: () => api.get<BiometricConsent>(endpoints.face.consent),
  grantConsent: () => api.post<BiometricConsent>(endpoints.face.consent, { consent_given: true }),
  refuseOrWithdrawConsent: () => api.post<BiometricConsent>(endpoints.face.consentWithdraw, {}),
  enroll: (frame: string) => api.post<FaceEnrollmentStatus>(endpoints.face.enrollment, { frame }),
  getEnrollment: () => api.get<FaceEnrollmentStatus>(endpoints.face.enrollment),
  verify: (eventId: string, frame: string) =>
    api.post<FaceVerificationStatus>(endpoints.face.verify, { event_id: eventId, frame }),
  verifyWithSession: (eventId: string, sessionId: string) =>
    api.post<FaceVerificationStatus>(endpoints.face.verify, {
      event_id: eventId,
      liveness_session_id: sessionId,
    }),
  livenessSession: () => api.post<LivenessSession>(endpoints.face.livenessSession),
  livenessCredentials: (sessionId: string) =>
    api.post<LivenessCredentials>(endpoints.face.livenessCredentials, {
      session_id: sessionId,
    }),
  livenessResult: (sessionId: string) =>
    api.post<LivenessResult>(endpoints.face.livenessResult, { session_id: sessionId }),
  getStatus: () => api.get<FaceMonitoringStatus>(endpoints.face.status),
};

export interface FaceMonitoringStatus {
  service_online: boolean;
  adapter: string;
  consent_text_loaded: boolean;
  checked_at: string;
  total_employees: number;
  enrolled_count: number;
  consent_granted_count: number;
  consent_active_count: number;
  today: { NOT_RUN: number; VERIFIED: number; INCONCLUSIVE: number; REJECTED: number };
  total_results: number;
  last_verification_at: string | null;
  recent: Array<{
    employee_name: string;
    status: string;
    liveness_status: string;
    reason: string;
    created_at: string;
  }>;
}
