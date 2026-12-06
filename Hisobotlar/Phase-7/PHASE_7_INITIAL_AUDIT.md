# PHASE 7 — INITIAL AUDIT

Sana: 2026-12-06. Real audit; mock/placeholder tekshirildi.

## Arxitektura
Vite+React+TS+Tailwind+shadcn+TanStack+Zustand+RHF+Zod+Recharts; Django+DRF+PostgreSQL+Redis+Celery+aiogram3+drf-spectacular. Telegram bot `backend/bot/`. Frontend `mini-app/src`. 3 rol/panel (OWNER/MANAGER/EMPLOYEE). Strict RBAC `is_business_owner==OWNER`. `mini-app/DESIGN.md` Indigo. 

## Nima real ishlaydi (verified)
- Backend **240 test PASS**, `check`, `makemigrations`, `ruff`, `spectacular`(0). 
- Frontend **67 test PASS**, tsc/eslint/prettier/build/audit. 
- 3 panels + dashboard. Auth (JWT+Telegram initData HMAC `/api/v1/auth/telegram/`). Attendance+geofence. Scheduling. Tasks. Employee360. Compensation. Analytics. Notifications+Celery. aiogram bot `/start`,`/help`,`/profile`, WebApp. Employee create. 
- Color migration to Indigo. 

## Nima faqat kod / BLOCKED
- **Real Telegram E2E** — token `backend/.env` da (foydalanuvchi aytdi, ko'rsatilmadi), lekin **real Telegram API + real qurilma (Desktop/Android/iOS) test bajarilmadi** → BLOCKED. 
- **Production webhook** (`TELEGRAM_WEBHOOK_URL`+secret+duplicate/idempotency) — polling rejimi mavjud; production webhook wired emas → BLOCKED. 
- **Production deployment** (HTTPS, secrets, prod DB) — konfiguratsiya tayyor, real serverga kirish yo'q → BLOCKED. 
- **Backup restore real data** — test bajarilmadi → BLOCKED. 
- **Load test** — bajarilmadi. 

## Bu bosqichda qilingan
3-rol Telegram + `/start`,`/help`,`/profile`,`Mario Pizza WorkTime` WebApp `TELEGRAM_WEBAPP_URL`, `/owner|manager|employee/dashboard`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBAPP_URL`. 

Hisobot: `Hisobotlar/Phase-7/`.
