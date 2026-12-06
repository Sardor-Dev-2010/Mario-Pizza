# PHASE_6 — Analytics QA Report

| Command | Result |
|---|---|
| `manage.py check` | 0 issues |
| `manage.py makemigrations --check --dry-run` | No changes detected |
| `pytest --collect-only` | 223 tests collected |
| `pytest -q` | **223 passed** |
| `ruff check` / `format --check` | PASS |
| `manage.py spectacular --validate` | **0 errors** |
| `npm run typecheck` / `lint` / `format:check` | PASS |
| `npm test` | **62 passed** (11 files) |
| `npm run build` / `npm audit` | PASS / 0 vulnerabilities |

Real HTTP (Docker, JWT): 8 analytics endpoint — barchasi 200.
Brauzer QA: 11 route × 3 breakpoint = 33 tekshiruv, 0 xato, 0 overflow.

Yangi testlar: 11 backend (KPI formulalari, DRAFT/CANCELLED chiqarilishi, workforce, productivity, compensation privacy, IDOR, cross-branch, invalid range, empty, unauthenticated) + 8 frontend (7 sahifa, empty state, employee UI gate).

Regressiya: barcha oldingi testlar o'zgarishsiz o'tdi.
