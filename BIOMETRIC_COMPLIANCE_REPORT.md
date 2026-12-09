# Biometric consent, retention, and license compliance report

**Project:** Mario Pizza WorkTime

**Scope:** Face enrollment/check-in consent and biometric erasure; third-party software/model license inventory

**Review date:** 2026-12-09

**Status:** Implementation review and repository audit; **not a claim of legal compliance, production readiness, or production deployment.** Lawyer review is required. Nothing in this report uses `legally compliant` or `fully compliant`.

## Executive result

The repository already had a fail-closed Face API and a `MockFaceAdapter`, with no raw face image persisted. This work adds:

- `BiometricConsent` for each employee, with `employee`, `consent_version`, `consent_status`, `consent_text_hash`, `consented_at`, `withdrawn_at`, `consent_method`, `created_at`, and `updated_at`.
- Versioned consent based on SHA-256 of the operator-supplied consent document. Re-granting is required when the document version/hash changes. `consent_status` is `GRANTED`, `WITHDRAWN`, or `NOT_GIVEN` at the API for employees without a record; stored records contain `GRANTED` or `WITHDRAWN`.
- Explicit employee checkbox (initially unchecked), full source consent text, retention/deletion explanation, source refusal/withdrawal text, manual fallback, and separate grant / refuse-or-withdraw controls.
- Consent-gated enrollment. No Face enrollment or verification can run on missing, withdrawn, stale-version, or inactive consent.
- Withdrawal/refusal stops verification, disables enrollment, sets `withdrawn_at`, records audit, and calls idempotent biometric deletion.
- Idempotent `delete_biometric_data`: clears `FaceEnrollment.template_reference`, `consent_sha256`, `enrolled_at`; keeps status `DISABLED`, retains `revoked_at`, and does not re-enable; deletes `FaceVerificationResult` rows; removes app-owned local temporary/artifact directories; removes app-owned object-storage prefixes when supported; invalidates known cache keys. Attendance records, attendance events, payroll, salary, and other business history are not deleted or changed by this erasure service.
- Consent audit events `face.consent.granted`, `face.consent.withdrawn`, `face.data.deleted`; rejection/failure paths remain fail closed. Audit payloads contain no raw image, face template, or secrets.
- An employee-facing `FaceScanner`. The employee opens the camera only after action, captures one JPEG frame into memory, sends base64 content only after explicit scan, then stops tracks. No `localStorage`, `sessionStorage`, IndexedDB, cookie, server-side image file, object-storage image, or raw frame database field is used.
- Check-in integration. For check-in, the employee obtains location, sees a confirmation dialog, then scans their own face; the check-in event is submitted by the authenticated employee, and `POST /api/v1/face/verify/` receives that employee's event id plus the in-memory frame. Face results cannot replace the separate explicit **manual check-in** fallback. Check-out behavior is unchanged.
- Manual check-in submits no frame and leaves face verification unset; authorized manual review can still occur. Consent refusal/withdrawal does not block explicitly chosen manual check-in; it blocks biometric processing.
- Employee consent and scan routes exist at `/employee/face`; check-in is available at `/employee` and `/employee/attendance`. Backend scope checks restrict access to one's own enrollment; verification checks event ownership. The Owner/Manager Face routes do not broaden employee-face access. Roles remain exactly `OWNER`, `MANAGER`, `EMPLOYEE`.
- A **local-only** Vite test surface (`VITE_LOCAL_TEST_MODE=true`, Vite `DEV=true`) permits phone + password login outside Telegram. It cannot be enabled in production. The repo has an idempotent `seed_test_accounts` command; see `docs/local/LOCAL_TEST_ACCOUNTS.md`. Credentials documented there are known local-only test credentials. Three accounts: OWNER, MANAGER, EMPLOYEE. No production test data was created, modified, or deleted.

## Supplied legal source documents

The following user-supplied texts were preserved without altering their supplied wording. They remain **“Loyiha — huquqiy tekshiruv va tasdiqlash talab qilinadi” / legal review pending**, not legal advice or approved policy:

- `docs/legal/BIOMETRIC_CONSENT_UZ.md` — biometric data-processing consent.
- `docs/legal/BIOMETRIC_RETENTION_POLICY.md` — retention/deletion policy; the source proposes 3 calendar days in specified trigger cases and says legal review is required.
- `docs/legal/BIOMETRIC_REFUSAL_PROCESS.md` — refusal/withdrawal form.
- Supplied third-party software/model license-review material retained in `docs/compliance/THIRD_PARTY_LICENSES.md`, `docs/compliance/MODEL_LICENSE_INVENTORY.md`, and `THIRD_PARTY_NOTICES.md`.
- User-approved source requirements in `docs/superpowers/specs/2026-12-09-phase23-complete-polish-face-polling-design.md` and `docs/superpowers/plans/2026-12-09-phase23-complete-polish-face-polling.md` remain unchanged.
- Locked `mini-app/DESIGN.md` was not edited; SHA-256 is `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a`.

The supplied consent document states processing purposes, categories, retention, protection, refusal/withdrawal, automated-review appeal, and a draft consent form. It proposes a 3-calendar-day internal deletion target after triggering conditions **subject to lawyer verification against applicable law**. It does not itself verify Uzbek legal requirements, actual retention periods, data-location requirements, controller/processor duties, employer rights, or employee obligations.

## Current technical truth

### Face data created today

The current `MockFaceAdapter` only returns whether `template_reference` and `frame` are non-empty. It does **not** create a real face embedding, run liveness/anti-spoofing, compare two frames, verify that the scanned person is the enrolled employee, or prove attendance reliability. `FaceEnrollment.template_reference` is an HMAC-SHA256 digest of the incoming frame using `settings.SECRET_KEY`; it is not a raw image or a biometric face embedding. With `MockFaceAdapter`, any non-empty frame from an employee with active consent + enrollment can return `VERIFIED`. The UI and this report call this a **local test flow**, not actual face recognition.

### Consent versioning

`consent_sha256()` reads `FACE_CONSENT_TEXT_PATH`, UTF-8, strips outer whitespace, and hashes the result. `consent_version` and `consent_text_hash` are set to that hash when consent is granted. Active consent requires `GRANTED`, `consented_at`, matching `consent_version`, matching `consent_text_hash`, and current document hash. No separate legal version number was invented.

### What remains outside this repository

No dlib library/model, MediaPipe library/model, `shape_predictor_68_face_landmarks.dat`, other `.dat`, `.onnx`, `.tflite`, `.task`, `.binarypb`, `.pb`, `.h5`, `.pt`, `.pth`, `.safetensors`, `.pkl`, or model asset was found. No checksum can honestly be recorded for a model that is not bundled. No external object-storage bucket, read replica, backup-retention configuration, encrypted production volume, or external cache service was inspected. No production environment was accessed.

Known source licenses supplied for review are:

- dlib library: Boost Software License 1.0.
- dlib-models repository license: CC0 1.0 Universal; **not blanket clearance for every individual model/dataset**.
- `shape_predictor_68_face_landmarks.dat`: iBUG 300-W-derived commercial restriction; commercial use blocked pending permission. `apps.faceverification.licensing.is_restricted_model` / `find_restricted_models` detects this known restricted filename. `find_restricted_models([backend, mini-app])` finds no restricted file in this checkout.
- MediaPipe source code: Apache License 2.0; model assets, datasets, and third-party components require separate verification.
- `shape_predictor_68_face_landmarks.dat` must not be added based only on dlib-models repository CC0.

### Repository decisions and dependency audit

- Root `DECISIONS.md` was checked and is absent.
- `Hisobotlar/Phase-23/DECISIONS.md` was read. Its earlier Face decision says “dlib/CC0 + MediaPipe”; that statement does **not** prove commercial clearance for individual dlib models. In particular `shape_predictor_68_face_landmarks.dat`, if introduced, conflicts with the current restricted-model finding until permission/license correction. No silent reliance on that stale note was used. No payroll formula was changed.
- `backend/requirements/base.txt`, `backend/requirements/development.txt`, `backend/requirements/production.txt`, `mini-app/package.json`, and `mini-app/package-lock.json` were inspected. There is no root `package.json`.
- `THIRD_PARTY_NOTICES.md` inventories installed Python and frontend transitive packages, versions, scope, and package-declared license metadata. `docs/compliance/THIRD_PARTY_LICENSES.md` records source-license review. `docs/compliance/MODEL_LICENSE_INVENTORY.md` records model asset status.
- Package-declared license metadata is not by itself a legal clearance. Full original notices in package distributions remain authoritative. Source package `LICENSE` / `COPYING` / `NOTICE` / attribution texts, optional platform packages, native libraries, fonts, images, dataset rights, and production SBOM are not fully verified. No `pip-licenses`, license-checker, or legal scanner was run; a generated metadata inventory was used. No vulnerability/license-clearance conclusion is made.

## Retention, replicas, backups, and deletion limits

The implemented erasure covers data this application creates in `FaceEnrollment`, `FaceVerificationResult`, app-owned local artifact/temp directories, app-owned object-storage prefixes when supported, and listed in-memory/cache keys. Repeated calls are safe. Attendance/payroll records intentionally remain.

It does **not** prove removal from:

- hardware camera buffers or browser process memory after frame destruction;
- reverse proxies, application server logs, request logs, screenshots, crash dumps, telemetry, CDN caches, external object-storage vendors without matching `listdir`/delete support, external cache services, search indexes, mirrors, read replicas, backups, disaster-recovery snapshots, or legally required retained records;
- operator copies, screenshots, employee-submitted copies, or biometric data in third-party adapters, which a real adapter would have to erase;
- any actual retention/deletion duty under applicable employment, privacy, data-protection, tax, audit, or other law.

No backup-scrub schedule, replica-lag verification, cache invalidation verification against a production cache, encryption-key disposal, or retention scheduler was added. The proposed 3-calendar-day period in `BIOMETRIC_RETENTION_POLICY.md` is not represented as a verified legal obligation. A production rollout requires an operator/data-processing map, retention schedule, backup policy, incident response, privacy notice, DPIA or equivalent assessment where required, vendor review, encryption, access controls, data-location review, employee refusal/withdrawal process, and lawyer approval. No retention scheduler was invented.

## Required legal / production review

1. Lawyer review of consent wording, age/employment constraints, withdrawal effects, retention, deletion, refusal, manual review, employee transparency, data-subject rights, notices, and authority to process.
2. Confirm whether a real employer needs separate employee acknowledgment/consent under employment law; consent cannot be replaced by a website checkbox if employer-level conditions are required.
3. Confirm actual retention period, data location, subprocessors, backups/replicas, security, incident response, model provider, and deletion verification. No jurisdiction-specific claim is asserted.
4. Select and audit a real `MockFaceAdapter` replacement. Pin exact library + model versions, source URLs, checksums, licenses, dataset restrictions, attribution, model cards, and third-party notices. Test accuracy, bias, privacy, spoofing/liveness, matching, enrollment quality, accessibility, retention, withdrawal, failure modes, and manager review.
5. Confirm no restricted or uncleared `shape_predictor_68_face_landmarks.dat`, dlib model, MediaPipe model, or other model can enter production.
6. Confirm scanner ergonomics, employee consent in localized language, manual review equivalence, appeals, accessibility, and worker dignity.
7. Verify every event type containing personal data, logs, attendance verification fields, object storage, caches, replicas, backups, and payroll relationships before production.

## Verification performed for this change

- Backend tests added for consent required, explicit grant/version/hash/status/timestamps/method/audit, version tracking, enrollment blocked before consent and after withdrawal, active-consent gating, withdrawal disabling, deletion, repeated idempotent deletion, `FaceVerificationResult` erasure, temporary/cache erasure, attendance + payroll preservation, scoped API, refusal, manual fallback exposure, restricted model detection, required documents, and `seed_test_accounts` idempotency with an existing globally unique attendance key.
- Frontend tests added for source consent text, initially unchecked consent, explicit grant, retention/deletion, refusal/withdrawal, manual fallback, no local frame storage, camera capture and camera error, check-in requires face + explicit confirmation, Face verification call, check-in manual fallback, local-only test login, and check-out preservation.
- Existing tests are retained; no test is deleted or weakened. One obsolete check-in test was replaced with a stricter test because check-in no longer submits on GPS alone. One local-test test was added; the pre-existing browser-fallback test still runs with local test mode disabled.
- Full backend + frontend verification results are recorded only after the commands actually run; see session verification output and PHASE23 supplemental notes. No production deployment or production polling test was run.

## Current blockers

Legal approval; actual biometric model/adapter selection and licenses; source/checksums; verified data retention/deletion in backups/replicas/caches; object-storage policy; encryption; data location; production logging; production secrets; production consent version; verified manual-review process; production test; explicit instruction to modify/delete any production test employee; explicit consent for any production deployment. This task creates no production data and deploys nothing.
