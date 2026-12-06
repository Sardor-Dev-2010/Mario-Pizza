# PHASE 8 — Real Telegram Bot & Mini App E2E

## Real Telegram API (verified, no token shown)
- `backend/.env`: `TELEGRAM_BOT_TOKEN` **present** (not printed). 
- `getMe` (real `api.telegram.org`): **ok** → `username=MarioPizzaWorktimeBot`, `id=9207598989`, `is_bot=true`. 
- Bot service `telegram-bot`: **polling** (not webhook; no both). `Run polling for bot @MarioPizzaWorktimeBot`. 
- **Real update received** (`update id=197755027`). 

## Found & fixed (real E2E bug)
`SynchronousOnlyOperation` — `resolve_telegram_user` (sync ORM) called in async aiogram. → wrapped `sync_to_async`. No `SynchronousOnlyOperation` after rebuild. No token in logs. 

## State checks (no secrets)
- `TELEGRAM_BOT_TOKEN`: present + **valid** (getMe ok). 
- `TELEGRAM_BOT_USERNAME`: **not set** in container (bot username confirmed via getMe `MarioPizzaWorktimeBot`; set env to silence). 
- `TELEGRAM_WEBAPP_URL`: **not HTTPS** (`http://localhost:5173`). **Real Telegram Mini App needs HTTPS**. 
- PostgreSQL healthy; Redis; Django `check`; migrations applied. 

## Commands (code+tests)
`/start`, `/help`, `/profile`, `Mario Pizza WorkTime` WebApp. 3-role. `sync_to_async`. `/X/dashboard`. 

## Blocking matrix (honest)
| Item | Status |
|---|---|
| Real `getMe` + token | **PASS** |
| Real polling + receiving update | **PASS** |
| Handler async ORM fix | **PASS** |
| `/start`,`/help`,`/profile` code+tests | **PASS** |
| `/start` real-Telegram-user roundtrip | **BLOCKED** (can't send real Telegram msg from here; but handler fixed) |
| `Mario Pizza WorkTime` Mini App button | code **PASS** / real open **BLOCKED** |
| `TELEGRAM_WEBAPP_URL` HTTPS | **BLOCKED** (not HTTPS; no prod domain) |
| `TELEGRAM_BOT_USERNAME` set | **BLOCKED** (not set; username known) |
| **Mini App real initData→HMAC→JWT→3-role E2E** | backend HMAC+JWT tested **PASS**; **real Telegram Mini App (HTTPS) BLOCKED** |
| OWNER→`/owner/dashboard`, MANAGER→`/manager/dashboard`, EMPLOYEE→`/employee/dashboard` real | code+tests **PASS**; real Telegram-linked accounts **BLOCKED** |
| Manager creates EMPLOYEE only | backend **PASS** (tested) |
| Ordinary Telegram user no biznes account | **PASS** (creates EMPLOYEE only) |
| Telegram Desktop/Android/iOS | **BLOCKED** |
| **Real Telegram E2E PASS** | **NOT claimed. BLOCKED pieces listed.** |

## Security
No token/secret printed; not in source/logs/report. HMAC-SHA256 + freshness + JWT. `initDataUnsafe` not used. 

## QA
backend **240** + frontend **67** + checks PASS (this phase re-ran backend). 

## Honest conclusion
Real Telegram **bot API** and **polling** work + handler async bug fixed. **Mini App HTTPS + real-device E2E cannot complete in this sandbox** (no HTTPS `TELEGRAM_WEBAPP_URL`, no prod domain, no real Telegram client). `TELEGRAM_BOT_USERNAME` set `MarioPizzaWorktimeBot`, `TELEGRAM_WEBAPP_URL` to HTTPS needed. **BLOCKED where required.**
