# Deep audit sweep (2026-12-17)

Scope: every backend app directory and every frontend feature directory, checked
with pattern analysis in this session, plus the manual flow reviews recorded in
the earlier QA reports. This is **not** a line-by-line human review of all
sources; the exact commands and counts below are reproducible.

## Backend (14 apps with models)

| App | Views | AllowAny | broad except | bare assert | raw SQL |
|---|---:|---:|---:|---:|---:|
| accounts | 22 | 6 refs (3 views + imports) | 0 | 0 | 0 |
| advances | 3 | 0 | 0 | 0 | 0 |
| attendance | 18 | 0 | 0 | 0 | 0 |
| audit | 1 | 0 | 0 | 0 | 0 |
| branches | 5 | 0 | 1 | 0 | 0 |
| compensation | 18 | 0 | 0 | 0 | 0 |
| dayoffs | 3 | 0 | 0 | 0 | 0 |
| departments | 2 | 0 | 0 | 0 | 0 |
| faceverification | 9 | 0 | 8 | 0 | 0 |
| notifications | 6 | 0 | 9 | 0 | 0 |
| productivity | 3 | 0 | 0 | 0 | 0 |
| recruitment | 3 | 0 | 0 | 0 | 0 |
| scheduling | 5 | 0 | 0 | 0 | 0 |
| tasks | 13 | 0 | 1 | 0 | 0 |

- AllowAny only on Telegram auth, password login and dev login (throttled;
  dev login double-gated by `DEBUG` + env flag).
- Broad `except` blocks are best-effort/fail-closed paths with logging, not
  silent `pass`.
- No `eval`, `exec`, `subprocess`, `os.system`, `pickle`, `yaml.load`, raw SQL,
  file uploads or mass-assignment loops (`for key in request.data`).

## Frontend (22 features)

All features: **0** HTML sinks, **0** dynamic `href`/`window.open`, **0**
localStorage/sessionStorage, **0** `JSON.parse`, **0** console statements.
Token storage exists only in `services/api/session.ts` (documented trade-off).

## Candidate issues (need manual confirmation)

1. **IDOR candidates:** 41 `pk=` lookups in API views; 30 have no scope call
   within the next 7 lines. Sample review shows many are branch lookups later
   validated by a service. Each candidate still needs a per-view review:
   `advances/api_views.py:130`, `dayoffs/api_views.py:116`,
   `analytics/views.py:109`, `tasks/views.py:121,136,231,247,248`,
   `compensation/phase23_views.py:53,54`.
2. **Accessibility:** 93 `<Input>` elements without an `id`, while `Field`
   renders a `htmlFor` label -> labels are not programmatically associated
   (WCAG 1.3.1 / 4.1.2). Example:
   `mini-app/src/features/employees/components/EmployeeForms.tsx:64,72,75,79`.
   Fix is mechanical (id/aria-label) but touches many forms.
3. 57 remaining drf-spectacular warnings are resolved enum/operationId names;
    schema has 0 errors.

## Verdict

No new Critical/High issue was found by this sweep. The IDOR candidate list and
the unlabeled-input count are open follow-ups that need a focused review pass,
not evidence of a vulnerability by themselves.
