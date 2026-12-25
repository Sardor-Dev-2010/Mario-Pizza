# Biometric compliance — engineering gap analysis

This is **not** legal advice and not a compliance certification. It lists what
the code does and what a qualified lawyer/controller must still decide. Source:
`BIOMETRIC_COMPLIANCE_REPORT.md` and the three `docs/legal/` drafts.

## Implemented in code

- Versioned, explicit employee consent; enrollment and verification fail closed
  without active consent of the current consent text hash.
- Refusal/withdrawal path disables enrollment and triggers idempotent erasure
  of local templates, face verification results, app-owned temp artifacts and
  cache keys; attendance and payroll history are preserved.
- Manual check-in fallback does not require biometric consent.
- Audit events for grant/withdraw/delete; no raw frame, template or secret in
  audit payloads.
- Real provider path stores only the provider's opaque `FaceId`; raw frames are
  sent over TLS and not persisted by this application.
- Remote `FaceId` deletion is attempted on withdrawal when a remote adapter is
  active.

## Requires lawyer / controller sign-off (NOT decided by code)

| Topic | Open question |
|---|---|
| DPIA / equivalent | Is a data-protection impact assessment required for this workforce processing? |
| Legal basis | Is employee consent valid under local employment law, or is a separate basis/notice required? |
| Retention | The draft "3 calendar days" internal target is not confirmed against law. |
| Data residency | Whether Rekognition processing/region and backups meet local data-location rules. |
| Processor terms | AWS DPA, subprocessor list, audit rights, breach notification timelines. |
| Deletion proof | How to verify deletion in backups, replicas, logs, CDN and third-party caches. |
| Transparency | Localized notice, access/erasure request workflow, appeal of automated decisions. |
| Manual equivalence | Whether the fallback and appeal process are genuinely equivalent in practice. |
| Model/vendor | License, dataset restrictions, bias/PAD testing evidence for the chosen provider. |
| Role separation | Who is controller vs processor and who signs the DPA. |

**Status:** BLOCKED. No legal approval was given in this repository. Do not
describe the system as legally compliant or production-certified.
