# PHASE 7 — Telegram Bot Report

Bot: aiogram 3 `backend/bot/main.py`. `create_bot(token=settings.TELEGRAM_BOT_TOKEN)`. Token **faqat backend env**, `.env.example` faqat `TELEGRAM_BOT_TOKEN`, frontendga chiqmaydi, logga yozilmaydi. `runbot`: `TELEGRAM_BOT_TOKEN` bo'lsa polling, bo'lmasa idle (no crash-loop). 

## Commands
`/start`, `/help`, `/profile`. 
- `/start`: `resolve_telegram_user` (existing or create **EMPLOYEE**, **no auto OWNER/MANAGER**), role-aware (`OWNER/MANAGER/EMPLOYEE`), `Mario Pizza WorkTime` WebApp. 
- `/profile`: faqat o'z safe ma'lumot. `/help`. 
- WebApp button `Mario Pizza WorkTime` → `TELEGRAM_WEBAPP_URL`, `/owner|manager|employee/dashboard`. 

## Env
`TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBAPP_URL`, `MINI_APP_URL`. **Token real E2E uchun `backend/.env` operator tomonidan**; `.env.example` toza. 

## Onboarding
Employee `/start`→EMPLOYEE; OWNER/MANAGER faqat himoyalangan `change_role`/`create_employee` (owner-only). Telegram account `telegram_id` unique; `resolve_telegram_user`. 

## Real status
Kod+test PASS. **Real Telegram API E2E BLOCKED.** 

## Webhook
Polling rejimi. Production webhook secret/duplicate **BLOCKED** (past Stage-2 natija). Polling+webhook bir vaqtda emas. 
