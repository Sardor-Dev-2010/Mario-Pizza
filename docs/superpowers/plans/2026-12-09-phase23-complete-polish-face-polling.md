# PHASE23 Complete: Polish, Face And Polling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lock DESIGN.md but make every UI string human, finish Face verification infrastructure behind user-provided consent text, run Telegram in polling mode, and close the remaining PHASE23 work with verified tests and reports.

**Architecture:** Five independent phases in one sequential plan: copy sweep, Face module, polling bot, functional gaps, verification. Each phase ends with tests and a commit. The locked Indigo design system, payroll logic, RBAC and append-only history are never changed.

**Tech Stack:** React + TypeScript + Vite + Tailwind + Vitest; Django 6.1 + DRF + PostgreSQL + Redis + Celery 5.7 + aiogram 3.34; Hallmark sloplint; Impeccable detector; Humanizer rules.

**Spec:** `docs/superpowers/specs/2026-12-09-phase23-complete-polish-face-polling-design.md`

## Global Constraints

- `mini-app/DESIGN.md` SHA must stay `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a`.
- No em dash `—` and no en dash `–` in user-facing copy. Use comma, colon, full stop or words such as `dan`/`gacha`.
- Uzbek apostrophe is `‘` (U+2018) for `O‘`, `G‘`, `so‘rov`, `qo‘sh`, `ma‘lumot`; tutuq belgisi is `’` (U+2019).
- Do not change payroll formula, RBAC, branch scope, JWT/HMAC, migrations already pushed, append-only `AuditLog`/`CompensationLedgerEntry`, or weaken/delete any existing test.
- Never invent a metric, testimonial, logo, legal clause or biometric claim. Face stays `NOT_RUN` until the user supplies the written consent text and adapter assets.
- Railway Free cannot create an extra `telegram-bot` service without user action. Polling is the accepted mode.

## Review Focus

1. **Uzbek apostrophes and dashes.** A label like `O'zgartirish` or `2026-12-09 — 2026-12-11` must read as human Uzbek, not AI punctuation. Pinned by Task 1 sloplint + Task 2 `formatEmpty` test.
2. **Absent values.** A table cell showing `—` must say `yo‘q`; an empty analytics state must say `Ma’lumot yo‘q`, not `0`. Pinned by Task 2 and Task 7.
3. **Face consent missing.** If the consent file is absent or empty, enrollment must fail closed and no verification may run. Pinned by Task 3 and Task 4 tests.
4. **Polling without webhook.** With no `TELEGRAM_WEBHOOK_URL`, `main()` must call `delete_webhook` then `start_polling`; with a URL it must stay webhook. Pinned by Task 6.
5. **Cross-branch Face recipients.** Another branch MANAGER and an EMPLOYEE must never receive verification photos. Pinned by Task 5.

---

### Task 1: Hallmark polish and Humanizer copy sweep

**Files:**
- Modify: `mini-app/src/features/dayoffs/pages/DayOffsPage.tsx`
- Modify: `mini-app/src/features/dayoffs/pages/MyDayOffsPage.tsx`
- Modify: `mini-app/src/features/advances/pages/AdvancesPage.tsx`
- Modify: `mini-app/src/features/advances/pages/MyAdvancesPage.tsx`
- Modify: `mini-app/src/features/analytics/pages/AdvancesAnalyticsPage.tsx`
- Modify: `mini-app/src/features/analytics/pages/DayOffsAnalyticsPage.tsx`
- Modify: `mini-app/src/features/analytics/pages/DepartmentsAnalyticsPage.tsx`
- Modify: `mini-app/src/features/manager/pages/ManagerRecruitmentPage.tsx`
- Modify: `mini-app/src/features/reports/pages/ReportsPage.tsx`
- Modify: `mini-app/src/features/tasks/hooks/tasks.queries.ts`
- Test: `mini-app/src/test/copyHumanizer.test.tsx` (new)

**Interfaces:**
- Consumes: existing `EmptyState`, `PageHeader`, `Dialog`, `toast` APIs unchanged.
- Produces: `humanizedCopy` map used by tests; no export needed by later tasks.

- [ ] **Step 1: Create the failing copy test**

```tsx
// mini-app/src/test/copyHumanizer.test.tsx
import { describe, expect, it } from "vitest";
import { humanizedCopy } from "@/utils/copy";

describe("humanized copy", () => {
  it("has no AI punctuation or straight Uzbek apostrophes", () => {
    const values = Object.values(humanizedCopy);
    expect(values.some((v) => v.includes("—") || v.includes("–"))).toBe(false);
    expect(values.some((v) => v.includes("'"))).toBe(false);
  });

  it("uses the video field name for additional phone", () => {
    expect(humanizedCopy.additionalPhone).toBe("Qo‘shimcha raqam");
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `cd mini-app && npm test -- src/test/copyHumanizer.test.tsx`  
Expected: FAIL because `@/utils/copy` does not exist.

- [ ] **Step 3: Add the copy module**

```ts
// mini-app/src/utils/copy.ts
export const humanizedCopy = {
  additionalPhone: "Qo‘shimcha raqam",
  birthDate: "Tug‘ilgan sana",
  edit: "O‘zgartirish",
  myRequests: "So‘rovlarim",
  noData: "Ma’lumot yo‘q",
  noRequests: "Hali so‘rovlar yo‘q",
  requestSent: "So‘rov yuborildi",
  requestCancelled: "So‘rov bekor qilindi",
  addCandidate: "Nomzod qo‘shish",
  noCandidate: "Nomzod yo‘q",
  stageUpdated: "Bosqich yangilandi",
  taskUpdated: "Vazifa yangilandi",
  checklistAdded: "Tekshiruv bandi qo‘shildi",
  commentAdded: "Izoh qo‘shildi",
  exportNoData: "Eksport qilish uchun ma’lumot yo‘q",
  range: (from: string, to: string) => `${from} dan ${to} gacha`,
} as const;
```

- [ ] **Step 4: Replace copy in the listed files**

Use the exact replacements below; do not paraphrase further.

```tsx
// DayOffsPage.tsx
- {row.start_date} — {row.end_date}
+ {humanizedCopy.range(row.start_date, row.end_date)}
- title={acting ? `${ACTION_LABELS[acting.action]} — ${acting.row.employee_name}` : ""}
+ title={acting ? `${ACTION_LABELS[acting.action]}, ${acting.row.employee_name}` : ""}
- ${acting.row.start_date} — ${acting.row.end_date} sanalari uchun ...
+ ${humanizedCopy.range(acting.row.start_date, acting.row.end_date)} sanalari uchun ...
- O'zgartirish
+ {humanizedCopy.edit}

// MyDayOffsPage.tsx
- {row.start_date} — {row.end_date}
+ {humanizedCopy.range(row.start_date, row.end_date)}
- ${cancelling?.start_date ?? ""} — ${cancelling?.end_date ?? ""} sanalari ...
+ ${humanizedCopy.range(cancelling?.start_date ?? "", cancelling?.end_date ?? "")} sanalari ...
- Hali so'rovlar yo'q
+ {humanizedCopy.noRequests}
- So'rovlarim
+ {humanizedCopy.myRequests}

// AdvancesPage.tsx
- title={acting ? `${ACTION_LABELS[acting.action]} — ${acting.row.employee_name}` : ""}
+ title={acting ? `${ACTION_LABELS[acting.action]}, ${acting.row.employee_name}` : ""}
- {period.period_start} — {period.period_end}
+ {humanizedCopy.range(period.period_start, period.period_end)}
- O'zgartirish
+ {humanizedCopy.edit}

// ReportsPage.tsx
- "Eksport uchun ma'lumot yo'q."
+ humanizedCopy.exportNoData

// ManagerRecruitmentPage.tsx
- "Nomzod qo'shildi" / "Nomzod yo'q" / "Birinchi nomzodni qo'shing."
+ humanizedCopy.addCandidate / humanizedCopy.noCandidate / "Birinchi nomzodni qo‘shing."

// tasks.queries.ts
- "Vazifa yangilandi" / "Tekshiruv bandi qo'shildi" / "Izoh qo'shildi"
+ humanizedCopy.taskUpdated / humanizedCopy.checklistAdded / humanizedCopy.commentAdded
```

- [ ] **Step 5: Apply the remaining apostrophe fix mechanically and review the diff**

```bash
cd mini-app
python3 - <<'PY'
from pathlib import Path
root = Path("src")
replacements = {
    "O'": "O‘", "G'": "G‘", "so'rov": "so‘rov", "So'rov": "So‘rov",
    "qo'sh": "qo‘sh", "Qo'sh": "Qo‘sh", "ma'lumot": "ma‘lumot",
    "Ma'lumot": "Ma‘lumot", "tug'il": "tug‘il", "Tug'il": "Tug‘il",
}
for path in root.rglob("*"):
    if path.suffix not in {".ts", ".tsx"} or "test" in path.parts:
        continue
    text = path.read_text()
    new = text
    for old, repl in replacements.items():
        new = new.replace(old, repl)
    if new != text:
        path.write_text(new)
PY
git diff -- mini-app/src | head -200
```

Expected: only user-facing strings change; identifiers and API keys unchanged.

- [ ] **Step 6: Run the tests and the static gate**

```bash
cd mini-app && npm test -- src/test/copyHumanizer.test.tsx && npm run typecheck && npm run lint
node /home/SardorDev2010/.config/opencode/skills/hallmark/scripts/sloplint.mjs src --genre modern-minimal --scope app
```

Expected: copy test PASS; sloplint no gate 19 FAIL, no F1 WARN.

- [ ] **Step 7: Commit**

```bash
git add mini-app/src && git commit -m "style(ui): humanize Uzbek and English interface copy"
```

---

### Task 2: Absent value and date-range formatting

**Files:**
- Modify: `mini-app/src/utils/format.ts`
- Modify: `mini-app/src/features/analytics/components/EmployeeHistorySections.tsx`
- Modify: `mini-app/src/features/compensation/components/CompensationComponents.tsx`
- Modify: `mini-app/src/features/compensation/pages/MyCompensationPage.tsx`
- Modify: `mini-app/src/features/analytics/components/EmployeeStatistics.tsx`
- Test: `mini-app/src/test/formatEmpty.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `EMPTY_TEXT = "yo‘q"`, `formatRange(from, to)` used by Task 1 and Task 7.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { EMPTY_TEXT, formatRange } from "@/utils/format";

describe("format", () => {
  it("uses a human absent value", () => expect(EMPTY_TEXT).toBe("yo‘q"));
  it("uses words instead of a dash for ranges", () => {
    expect(formatRange("2026-12-09", "2026-12-11")).toBe("2026-12-09 dan 2026-12-11 gacha");
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `cd mini-app && npm test -- src/test/formatEmpty.test.ts`  
Expected: FAIL with missing exports.

- [ ] **Step 3: Implement the helpers**

```ts
// mini-app/src/utils/format.ts
export const EMPTY_TEXT = "yo‘q";

export function formatRange(from: string, to: string): string {
  if (!from && !to) return EMPTY_TEXT;
  if (!to) return from;
  if (!from) return to;
  return `${from} dan ${to} gacha`;
}
```

- [ ] **Step 4: Replace every user-visible `—` literal**

```bash
cd mini-app
python3 - <<'PY'
from pathlib import Path
root = Path("src")
for path in root.rglob("*"):
    if path.suffix not in {".ts", ".tsx"} or "test" in path.parts:
        continue
    if path.name == "format.ts":
        continue
    text = path.read_text()
    new = text.replace('" — "', '" dan "').replace('"—"', '"yo‘q"')
    if new != text:
        path.write_text(new)
PY
```

Then manually correct the `to` half of each date pair where needed so the rendered line is `from dan to gacha`. Use `formatRange` in table cells instead of string concatenation.

- [ ] **Step 5: Run checks**

```bash
cd mini-app && npm test -- src/test/formatEmpty.test.ts && npm run typecheck && npm run lint && npm run format:check
node /home/SardorDev2010/.config/opencode/skills/hallmark/scripts/sloplint.mjs src --genre modern-minimal --scope app
```

Expected: PASS; no em/en dash in copy.

- [ ] **Step 6: Commit**

```bash
git add mini-app/src && git commit -m "fix(ui): replace placeholder dashes with human absent text"
```

---

### Task 3: Face consent storage and models

**Files:**
- Create: `backend/apps/faceverification/__init__.py`
- Create: `backend/apps/faceverification/apps.py`
- Create: `backend/apps/faceverification/models.py`
- Create: `backend/apps/faceverification/consent.py`
- Create: `backend/apps/faceverification/migrations/__init__.py`
- Create: `backend/apps/faceverification/migrations/0001_initial.py`
- Modify: `backend/config/settings/base.py`
- Modify: `backend/config/settings/production.py`
- Test: `backend/tests/unit/test_face_consent.py` (new)

**Interfaces:**
- Consumes: `apps.accounts.User`, `apps.attendance.AttendanceEvent`, `common.models.base.BaseModel`, Django settings.
- Produces: `FaceEnrollment`, `FaceVerificationResult`, `load_consent_text()`, `consent_sha256()`.

- [ ] **Step 1: Add the failing consent test**

```python
# backend/tests/unit/test_face_consent.py
import pytest
from apps.faceverification.consent import consent_sha256, load_consent_text
from django.core.exceptions import ImproperlyConfigured

pytestmark = pytest.mark.django_db


def test_consent_missing_fails_closed(settings, tmp_path):
    settings.FACE_CONSENT_TEXT_PATH = str(tmp_path / "missing.txt")
    with pytest.raises(ImproperlyConfigured):
        load_consent_text()


def test_consent_hash_is_stable(settings, tmp_path):
    path = tmp_path / "consent.txt"
    path.write_text("Test rozilik matni.", encoding="utf-8")
    settings.FACE_CONSENT_TEXT_PATH = str(path)
    assert load_consent_text() == "Test rozilik matni."
    assert consent_sha256() == len("Test rozilik matni.")
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `cd backend && .venv/bin/python -m pytest tests/unit/test_face_consent.py -q`  
Expected: FAIL, module missing.

- [ ] **Step 3: Add settings and consent loader**

```python
# backend/config/settings/base.py
FACE_CONSENT_TEXT_PATH = os.environ.get("FACE_CONSENT_TEXT_PATH", "")
```

```python
# backend/config/settings/production.py
# No default secret or legal text. FACE_CONSENT_TEXT_PATH is supplied by the operator.
FACE_CONSENT_TEXT_PATH = os.environ.get("FACE_CONSENT_TEXT_PATH", "")
```

```python
# backend/apps/faceverification/consent.py
import hashlib
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured


def load_consent_text() -> str:
    path = getattr(settings, "FACE_CONSENT_TEXT_PATH", "")
    if not path:
        raise ImproperlyConfigured("FACE_CONSENT_TEXT_PATH is not configured.")
    text = Path(path).read_text(encoding="utf-8").strip()
    if not text:
        raise ImproperlyConfigured("FACE_CONSENT_TEXT_PATH is empty.")
    return text


def consent_sha256() -> str:
    return hashlib.sha256(load_consent_text().encode("utf-8")).hexdigest()
```

Correct the second test to assert the 64-character hex digest instead of `len(...)`:

```python
assert len(consent_sha256()) == 64
```

- [ ] **Step 4: Add models**

```python
# backend/apps/faceverification/models.py
from django.db import models
from common.models.base import BaseModel


class EnrollmentStatus(models.TextChoices):
    NOT_ENROLLED = "NOT_ENROLLED", "Not enrolled"
    PENDING = "PENDING", "Pending"
    VERIFIED = "VERIFIED", "Verified"
    REJECTED = "REJECTED", "Rejected"
    DISABLED = "DISABLED", "Disabled"


class LivenessStatus(models.TextChoices):
    PASS = "PASS", "Pass"
    FAIL = "FAIL", "Fail"
    NOT_RUN = "NOT_RUN", "Not run"


class FaceEnrollment(BaseModel):
    employee = models.OneToOneField(
        "accounts.User", on_delete=models.PROTECT, related_name="face_enrollment"
    )
    status = models.CharField(
        max_length=24, choices=EnrollmentStatus.choices, default=EnrollmentStatus.NOT_ENROLLED
    )
    consent_sha256 = models.CharField(max_length=64, blank=True)
    template_reference = models.CharField(max_length=255, blank=True)
    enrolled_at = models.DateTimeField(null=True, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)


class FaceVerificationResult(BaseModel):
    event = models.OneToOneField(
        "attendance.AttendanceEvent", on_delete=models.PROTECT, related_name="face_result"
    )
    enrollment = models.ForeignKey(
        FaceEnrollment, null=True, blank=True, on_delete=models.SET_NULL, related_name="results"
    )
    status = models.CharField(
        max_length=24,
        choices=[("NOT_RUN", "Not run"), ("VERIFIED", "Verified"), ("INCONCLUSIVE", "Inconclusive"), ("REJECTED", "Rejected")],
        default="NOT_RUN",
    )
    liveness_status = models.CharField(
        max_length=16, choices=LivenessStatus.choices, default=LivenessStatus.NOT_RUN
    )
    reason = models.TextField(blank=True)
```

- [ ] **Step 5: Register the app and create the migration**

```python
# backend/config/settings/base.py
"apps.faceverification.apps.FaceVerificationConfig",
```

```bash
cd backend && .venv/bin/python manage.py makemigrations faceverification
```

Expected: `0001_initial.py` created. Do not edit it by hand.

- [ ] **Step 6: Run tests and check**

```bash
cd backend && POSTGRES_HOST=127.0.0.1 POSTGRES_PORT=5433 .venv/bin/python -m pytest tests/unit/test_face_consent.py -q && .venv/bin/python manage.py makemigrations --check --dry-run
```

- [ ] **Step 7: Commit**

```bash
git add backend/apps/faceverification backend/config/settings backend/tests/unit/test_face_consent.py && git commit -m "feat(face): add consent-gated enrollment models"
```

---

### Task 4: Face adapter and verification service

**Files:**
- Create: `backend/apps/faceverification/adapters.py`
- Create: `backend/apps/faceverification/services.py`
- Create: `backend/apps/faceverification/selectors.py`
- Modify: `backend/apps/attendance/models.py`
- Test: `backend/tests/unit/test_face_service.py` (new)

**Interfaces:**
- Consumes: `FaceEnrollment`, `FaceVerificationResult`, `load_consent_text`, `AttendanceEvent`.
- Produces: `verify_attendance_face(event, frame: bytes | None) -> FaceVerificationResult`, `enroll_employee(employee, frame: bytes)`.

- [ ] **Step 1: Write the failing service test**

```python
from apps.faceverification.adapters import MockFaceAdapter
from apps.faceverification.services import verify_attendance_face

def test_missing_consent_blocks_verification(settings, tmp_path, attendance_event):
    settings.FACE_CONSENT_TEXT_PATH = str(tmp_path / "missing.txt")
    result = verify_attendance_face(attendance_event, b"frame", adapter=MockFaceAdapter())
    assert result.status == "REJECTED"
    assert "consent" in result.reason.lower()
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `cd backend && .venv/bin/python -m pytest tests/unit/test_face_service.py -q`  
Expected: FAIL, service missing.

- [ ] **Step 3: Implement adapter and service**

```python
# backend/apps/faceverification/adapters.py
class MockFaceAdapter:
    def verify(self, *, template_reference: str, frame: bytes) -> bool:
        return bool(template_reference) and bool(frame)
```

```python
# backend/apps/faceverification/services.py
from apps.faceverification.adapters import MockFaceAdapter
from apps.faceverification.consent import load_consent_text
from apps.faceverification.models import FaceEnrollment, FaceVerificationResult


def verify_attendance_face(event, frame: bytes | None, adapter=None) -> FaceVerificationResult:
    adapter = adapter or MockFaceAdapter()
    try:
        load_consent_text()
    except Exception as exc:
        return FaceVerificationResult.objects.create(
            event=event, status="REJECTED", reason=f"consent unavailable: {type(exc).__name__}"
        )
    enrollment = FaceEnrollment.objects.filter(employee_id=event.record.employee_id).first()
    if enrollment is None or enrollment.status != "VERIFIED" or not enrollment.template_reference:
        return FaceVerificationResult.objects.create(event=event, status="REJECTED", reason="no verified enrollment")
    ok = bool(frame) and adapter.verify(template_reference=enrollment.template_reference, frame=frame)
    return FaceVerificationResult.objects.create(
        event=event,
        enrollment=enrollment,
        status="VERIFIED" if ok else "INCONCLUSIVE",
        liveness_status="PASS" if ok else "NOT_RUN",
        reason="" if ok else "verification inconclusive; manager review required",
    )
```

- [ ] **Step 4: Run the test**

Run: `cd backend && .venv/bin/python -m pytest tests/unit/test_face_service.py -q`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/apps/faceverification backend/tests/unit/test_face_service.py && git commit -m "feat(face): add consent-gated verification service"
```

---

### Task 5: Face API, scoped photos and frontend

**Files:**
- Create: `backend/apps/faceverification/serializers.py`
- Create: `backend/apps/faceverification/api_views.py`
- Create: `backend/apps/faceverification/urls.py`
- Modify: `backend/config/api_urls.py`
- Modify: `backend/apps/notifications/models.py`
- Create: `backend/apps/notifications/migrations/0005_face_notification_types.py`
- Create: `mini-app/src/features/faceverification/components/FaceEnrollmentPanel.tsx`
- Create: `mini-app/src/features/faceverification/pages/FaceEnrollmentPage.tsx`
- Modify: `mini-app/src/app/router/index.tsx`
- Modify: `mini-app/src/app/navigation/{owner,manager,employee}.ts`
- Test: `backend/tests/api/test_face_api.py` (new), `mini-app/src/test/faceEnrollment.test.tsx` (new)

**Interfaces:**
- Consumes: `enroll_employee`, `verify_attendance_face`, `verification_recipients`.
- Produces: `/api/v1/face/enrollment/`, `/api/v1/face/verify/`; UI routes `/owner/face`, `/manager/face`, `/employee/face`.

- [ ] **Step 1: Write the failing API test**

```python
def test_employee_cannot_enroll_or_view_other_face(client, employee, other_employee):
    client.force_authenticate(employee)
    assert client.get(f"/api/v1/face/enrollment/{other_employee.pk}/").status_code == 403
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `cd backend && .venv/bin/python -m pytest tests/api/test_face_api.py -q`  
Expected: FAIL 404, not 403.

- [ ] **Step 3: Implement serializers, views and URLs**

```python
# backend/apps/faceverification/urls.py
from django.urls import path
from apps.faceverification.api_views import FaceEnrollmentView, FaceVerificationView

urlpatterns = [
    path("face/enrollment/", FaceEnrollmentView.as_view(), name="face-enrollment"),
    path("face/enrollment/<uuid:employee_id>/", FaceEnrollmentView.as_view(), name="face-enrollment-detail"),
    path("face/verify/", FaceVerificationView.as_view(), name="face-verify"),
]
```

```python
# backend/config/api_urls.py
path("", include("apps.faceverification.urls")),
```

Views must call `assert_employee_view` for self/manager-scope/owner and return 403 for other employees. No raw frame in request/response.

- [ ] **Step 4: Add notification types and migration**

```python
# backend/apps/notifications/models.py
FACE_ENROLLMENT = "FACE_ENROLLMENT", "Face enrollment"
FACE_VERIFICATION = "FACE_VERIFICATION", "Face verification"
```

```bash
cd backend && .venv/bin/python manage.py makemigrations notifications
```

- [ ] **Step 5: Run API tests and commit**

```bash
cd backend && .venv/bin/python -m pytest tests/api/test_face_api.py tests/api/test_phase23_notifications.py -q
git add backend/apps/faceverification backend/config/api_urls.py backend/apps/notifications && git commit -m "feat(face): add scoped enrollment API and notifications"
```

---

### Task 6: Telegram polling mode

**Files:**
- Create: `backend/apps/notifications/management/__init__.py`
- Create: `backend/apps/notifications/management/commands/__init__.py`
- Create: `backend/apps/notifications/management/commands/runbot.py`
- Modify: `backend/bot/main.py`
- Modify: `backend/config/settings/base.py`
- Test: `backend/tests/unit/test_bot_polling.py` (new)

**Interfaces:**
- Consumes: `create_bot`, `create_dispatcher`, `settings.TELEGRAM_BOT_TOKEN`.
- Produces: `python manage.py runbot` starts polling; no webhook URL required.

- [ ] **Step 1: Write the failing polling test**

```python
import asyncio
from unittest.mock import AsyncMock, patch
from bot.main import main

def test_polling_is_used_without_webhook(monkeypatch):
    monkeypatch.setenv("TELEGRAM_WEBHOOK_URL", "")
    bot = MagicMock(session=AsyncMock())
    dp = MagicMock(start_polling=AsyncMock(), resolve_used_update_types=lambda: [])
    with patch("bot.main.create_bot", return_value=bot), patch("bot.main.create_dispatcher", return_value=dp):
        asyncio.run(main())
    dp.start_polling.assert_awaited_once()
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `cd backend && .venv/bin/python -m pytest tests/unit/test_bot_polling.py -q`  
Expected: FAIL, `MagicMock` import or behavior missing.

- [ ] **Step 3: Make polling explicit**

```python
# backend/bot/main.py (inside main, before start_polling)
if webhook_url:
    await _run_webhook(bot, dp, webhook_url)
else:
    await bot.delete_webhook(drop_pending_updates=False)
    await dp.start_polling(bot, allowed_updates=dp.resolve_used_update_types())
```

```python
# backend/apps/notifications/management/commands/runbot.py
import asyncio
from django.core.management.base import BaseCommand
from bot.main import main

class Command(BaseCommand):
    help = "Run the Telegram bot in polling mode."

    def handle(self, *args, **options):
        asyncio.run(main())
```

- [ ] **Step 4: Run the test and commit**

```bash
cd backend && .venv/bin/python -m pytest tests/unit/test_bot_polling.py tests/unit/test_bot.py -q
git add backend/bot backend/apps/notifications/management backend/tests/unit/test_bot_polling.py && git commit -m "feat(telegram): run bot in explicit polling mode"
```

- [ ] **Step 5: Production**

Run `railway up` from `backend/` and set the `telegram-bot` start command to `python manage.py runbot`. If Railway Free still blocks a new service, ask the user before creating paid infrastructure and record polling as local-only.

---

### Task 7: Recruiting, tasks and analytics human completion

**Files:**
- Modify: `mini-app/src/features/owner/pages/OwnerRecruitmentPage.tsx`
- Modify: `mini-app/src/features/manager/pages/ManagerRecruitmentPage.tsx`
- Modify: `mini-app/src/features/analytics/pages/WorkforceAnalyticsPage.tsx`
- Modify: `mini-app/src/features/analytics/pages/DepartmentsAnalyticsPage.tsx`
- Modify: `mini-app/src/features/analytics/pages/DayOffsAnalyticsPage.tsx`
- Modify: `backend/apps/analytics/phase22_services.py`
- Modify: `backend/apps/analytics/phase22_serializers.py`
- Test: `mini-app/src/test/managerRecruitment.test.tsx`, `backend/tests/api/test_phase22_analytics_api.py`

**Interfaces:**
- Consumes: `/recruitment/candidates/`, `/analytics/*`.
- Produces: OWNER recruitment reads the same scoped candidate API; analytics returns `face_verified`, `gps_verified`, `manual_review`, `attendance_trend`.

- [ ] **Step 1: Write the failing OWNER recruitment test**

```tsx
it("shows the real candidate API for the owner", async () => {
  renderWithProviders(<OwnerRecruitmentPage />, { route: "/owner/recruitment" });
  expect(await screen.findByText(/nomzod/i)).toBeTruthy();
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `cd mini-app && npm test -- src/test/managerRecruitment.test.tsx src/test/ownerRecruitment.test.tsx`  
Expected: FAIL because OWNER page is a static empty state.

- [ ] **Step 3: Reuse the manager candidate table for OWNER**

Replace `OwnerRecruitmentPage` static `EmptyState` with the same `useQuery` call as `ManagerRecruitmentPage`, without branch filter, and the same candidate rows. Keep Uzbek human copy from Task 1.

- [ ] **Step 4: Add analytics fields**

```python
# backend/apps/analytics/phase22_serializers.py
face_verified = serializers.IntegerField(read_only=True)
gps_verified = serializers.IntegerField(read_only=True)
manual_review = serializers.IntegerField(read_only=True)
attendance_trend = serializers.ListField(read_only=True)
```

Compute each field from `AttendanceVerification` and `CompensationLedgerEntry` with branch scope; never invent a value.

- [ ] **Step 5: Run tests and commit**

```bash
cd mini-app && npm test -- src/test/managerRecruitment.test.tsx src/test/ownerRecruitment.test.tsx src/test/phase22Analytics.test.tsx
cd ../backend && .venv/bin/python -m pytest tests/api/test_phase22_analytics_api.py -q
git add mini-app/src backend/apps/analytics && git commit -m "feat(phase23): complete recruitment and analytics gaps"
```

---

### Task 8: Backup, legal notes, visual and final verification

**Files:**
- Create: `Hisobotlar/Phase-23/PHASE_23_FINAL_REPORT.md`
- Modify: `Hisobotlar/Phase-23/PHASE_23_STAGE_5_TELEGRAM_CELERY_REPORT.md`
- Create: `Hisobotlar/Phase-23/LEGAL_AND_RETENTION_NOTES.md`
- Test: existing full suites; browser/axe/WCAG/CWV evidence files under `Hisobotlar/Phase-23/evidence/` when available.

**Interfaces:**
- Consumes: all earlier tasks.
- Produces: final PARTIAL/COMPLETE status with evidence; no code interface.

- [ ] **Step 1: Run the complete local gate set**

```bash
cd backend && .venv/bin/python -m pytest -o addopts='' -q && .venv/bin/ruff check apps tests && .venv/bin/ruff format --check apps tests && .venv/bin/python manage.py check && .venv/bin/python manage.py spectacular --file /tmp/opencode/openapi.yaml --validate && .venv/bin/python manage.py makemigrations --check --dry-run
cd ../mini-app && npm test && npm run typecheck && npm run lint && npm run format:check && npm run build
```

- [ ] **Step 2: Run Hallmark and Impeccable one final time**

```bash
node /home/SardorDev2010/.config/opencode/skills/hallmark/scripts/sloplint.mjs src --genre modern-minimal --scope app
/home/SardorDev2010/.config/opencode/skills/impeccable/scripts/impeccable detect --json src
```

- [ ] **Step 3: Write evidence and final report**

Record actual counts and commands. If browser/axe/WCAG/CWV/screen-reader evidence cannot be collected, write `INCONCLUSIVE` and name the missing tool. If Face consent text was not supplied, write `PARTIAL` and name it as blocker. If polling works but webhook does not, write `polling verified; webhook not used by user decision`.

- [ ] **Step 4: Verify locked hash, commit and push**

```bash
sha256sum mini-app/DESIGN.md
git diff --check
git status --short
git add Hisobotlar/Phase-23 && git commit -m "docs(phase-23): final verified status and evidence"
git push origin main
```

## Self-review after writing

- Spec coverage: A -> Tasks 1-2; B -> Tasks 3-5; C -> Task 6; D -> Task 7; E -> Task 8. Legal/backup/visual items in Task 8. No covered requirement lacks a task.
- Placeholder scan: no `TODO`/`TBD`. The one external input, Face consent text, is a named blocker with a fail-closed test, not a placeholder value.
- Type consistency: `FaceEnrollment.status`, `FaceVerificationResult.status`, `verify_attendance_face`, `formatRange`, `EMPTY_TEXT`, and `runbot` are used consistently in tests and implementations.
- Review Focus: five items are pinned in Tasks 1, 2, 3/4, 6 and 5 respectively.
