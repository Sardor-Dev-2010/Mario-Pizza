# Face ID / biometric verification — production test plan

Status: **design + backend adapter ready; real AWS/device validation BLOCKED.**
The mock adapter is **never** accepted as real Face ID. It remains a local
test-only adapter and fails closed outside `DEBUG` unless explicitly allowed.

## Selected provider

AWS Rekognition:

1. `create_face_liveness_session` — short selfie-video challenge on the client
   (AWS Amplify FaceLivenessDetector for Web/iOS/Android).
2. `get_face_liveness_session_results` — `LivenessDecision` plus the selfie frame.
3. `index_faces` into a private Collection at enrollment; only the opaque
   `FaceId` is stored in `FaceEnrollment.template_reference`.
4. `search_faces_by_image` with that `FaceId` for 1:1 matching at check-in.
5. `delete_faces` on consent withdrawal / erasure.

Configuration (environment, never committed):
`FACE_VERIFICATION_ADAPTER=rekognition`,
`FACE_REKOGNITION_COLLECTION_ID`, `FACE_REKOGNITION_REGION`,
`FACE_REKOGNITION_THRESHOLD` (default 90), plus standard AWS credentials.

boto3 is pinned in `backend/requirements/base.txt`. Without these values the
adapter returns `UnavailableFaceAdapter` and every biometric request fails closed.

## Test matrix

| Area | Case | Expected | Status |
|---|---|---|---|
| Consent | no consent record | 403 on enroll / liveness | automated (pytest) |
| Consent | withdrawn consent | 403, no session created | automated |
| Consent | consent text hash changed | active consent = false, re-grant required | automated |
| Provider | adapter unconfigured | 409 ConfigurationRequired, no fallback to mock | automated |
| Provider | boto3 missing | UnavailableFaceAdapter | automated |
| Enroll | no face detected | error, no template saved | automated (mocked client) |
| Enroll | real face | FaceId stored, no raw image persisted | automated (mocked) |
| Liveness | session owned by another employee | 403 | automated |
| Liveness | `REAL` | selfie cached once, 300s TTL | automated |
| Liveness | `SPOOF` / any other decision | no selfie cached, verification impossible | automated |
| Liveness | reused/expired session | 400 on verify | automated |
| Verify | similarity >= threshold | VERIFIED | automated (mocked) |
| Verify | similarity < threshold | INCONCLUSIVE → manual review | automated (mocked) |
| Verify | wrong person's face | INCONCLUSIVE, never VERIFIED | automated (mocked) |
| Verify | empty frame / missing session | 400 | automated |
| Erasure | consent withdrawn | remote `delete_faces` + local erase, attendance/payroll preserved | automated (mocked) |
| RBAC | manager/other employee reads face data | 403 | automated |
| Replay | same session consumed twice | second attempt 400 | automated |
| **Real camera capture / liveness challenge** | actual device, Amplify SDK | decision REAL/SPOOF | **BLOCKED** — no Web SDK installed, no AWS account/credentials |
| **Real AWS API call** | live collection | real FaceId / decision | **BLOCKED** — no AWS credentials |
| Bias / PAD / accessibility | vendor lab reports, iBeta, WCAG | documented evidence | **BLOCKED** — vendor review required |
| Legal | DPIA, retention schedule, lawyer approval | signed documents | **BLOCKED** — see `BIOMETRIC_COMPLIANCE_REPORT.md` |

## Manual steps once AWS access exists

1. Create a private Rekognition Collection in an approved region.
2. Install `@aws-amplify/ui-react` + `aws-amplify` in the mini app and add the
   FaceLivenessDetector component to `/employee/face`.
3. Call `POST /api/v1/face/liveness/session/`, run the challenge, call
   `POST /api/v1/face/liveness/result/`, then `POST /api/v1/face/verify/` with
   `liveness_session_id` (no frame is sent by the client at that step).
4. Verify rejected cases: printed photo, screen replay, 3D mask, wrong person,
   poor light, interrupted session, offline retry, double submit.
5. Repeat erasure and confirm the FaceId no longer exists in the Collection.
6. Run the full pytest/Vitest suites and `pytest tests/unit/test_api_schema.py`.

## Never claim

- That a non-empty frame from MockFaceAdapter proves a real person was present.
- That liveness passed without a provider `REAL` decision.
- That legal/compliance obligations are satisfied by code alone.
