# Legal documents mirrored for the production image

These files are copies of the canonical documents in `docs/legal/` at the
repository root. The backend Docker build context is `backend/`, so the root
`docs/` folder cannot be copied into the image; this mirror is what the
production image ships at `/docs/legal/`.

Canonical source: `docs/legal/`. Update both places together (the copies are
byte-identical; see `docs/operations/PRODUCTION_RUNBOOK.md`).

Used by:
- `FACE_CONSENT_TEXT_PATH=/docs/legal/BIOMETRIC_CONSENT_UZ.md`
- `FaceConsentView` retention/refusal text (`_read_legal_document`)
