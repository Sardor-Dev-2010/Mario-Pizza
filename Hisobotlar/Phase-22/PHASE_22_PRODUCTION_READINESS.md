# PHASE 22 — Production Readiness

Sana: 2026-12-08 · Yakuniy holat: **PARTIAL / DEPLOYED** (backend + frontend production'da; 4 tashqi tasdiqlash BLOCKED/INCONCLUSIVE)

## 1. Deploy qilindi

**Backend:** `railway up -s 6f5e5b63-b654-4dda-96ed-3645d3b145d6 -e 840913f1-1ef2-4830-a7d0-3fce2a8cccbc --project 3801a18e-8cc3-4357-a2b3-58b9b7f51c94 --detach` (backend source).
Deployment success; `python manage.py showmigrations advances` yangi appni ko'rsatdi.

**Migratsiyalar** (`railway ssh ... "python manage.py migrate --noinput"`):
```
Applying departments.0001_initial... OK
Applying accounts.0011_employeeprofile_department... OK
Applying advances.0001_initial... OK
Applying dayoffs.0001_initial... OK
```
Barchasi qo'shimcha (additive); destruktiv DDL yo'q; mavjud ma'lumotlar o'zgarishsiz. Production yozish operatsiyasi sifatida **faqat migratsiya** bajarildi — test/biznes ma'lumoti yaratilmadi, o'zgartirilmadi yoki o'chirilmadi.

**Frontend:** `vercel deploy --prod --yes --scope team_Rn9OwcrnH3bbFUz4oCAHCG8L` (mini-app) → `https://mario-pizza-worktime-7153te5op.vercel.app` **Production / Ready**.
`vercel alias set mario-pizza-worktime-7153te5op.vercel.app mario-pizza-worktime.vercel.app --scope team_Rn9OwcrnH3bbFUz4oCAHCG8L` → alias yangilandi.

## 2. Production verify (read-only)

| Tekshiruv | Natija |
|---|---|
| `https://backend-production-208b90b9.up.railway.app/health/` | 200 |
| `/api/schema/`, `/api/docs/` | 200, 404 emas |
| `https://mario-pizza-worktime.vercel.app` | 200 |
| Deployed JS bundle | `/advances/`, `/day-offs/` yo'llari mavjud (`index-CpikrVIF.js`) |
| `/api/v1/departments/`, `/day-offs/`, `/advances/`, `/analytics/{departments,day-offs,advances}/` anonymous | 401 |
| OWNER / MANAGER (haqiqiy test account, token chop etilmadi) | 6 endpoint ham 200, ro'yxatlar `count=0` |
| EMPLOYEE | Department 403; DayOff/Advance 200 (faqat o'zi); Analytics 403 |

## 3. Environment va xizmatlar

`railway variables --json` (faqat **nomerlar**, qiymatlar chop etilmadi): `ALLOWED_HOSTS`, `CELERY_BROKER_URL`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `DJANGO_SECRET_KEY`, `DJANGO_SETTINGS_MODULE`, `POSTGRES_{DB,HOST,PASSWORD,PORT,USER}`, `REDIS_URL`, `TELEGRAM_{BOT_TOKEN,BOT_USERNAME,WEBAPP_URL,AUTH_MAX_AGE_SECONDS}` mavjud.

`railway status --project ... --environment production`: backend, celery-beat, celery-worker, Redis, Postgres — **Online**. Mahalliy docker stack: db/redis **healthy**.

## 4. Migratsiya rejasi va sog'liq

- `manage.py check` — 0 issues.
- `makemigrations --check --dry-run` — No changes detected.
- `migrate --plan` (mahalliy, qo'llanilgandan keyin) — No planned migration operations.
- `pytest` — **349 passed**; frontend `npm test` — **132 passed**; tsc/eslint/prettier/build toza; `spectacular --validate` — Errors 0.

## 5. BACKED UP? — YO'Q

Production Postgres **backup/restore/retention hech qachon tekshirilmagan**. Railway'da `postgres-volume` mavjudligi backup qilingan degani emas. Shuning uchun: **backup bajarildi deb da'vo qilinmaydi**, restore mashqi o'tkazilmadi. Migratsiyalar faqat additive bo'lgani uchun xavf past, lekin tasdiqlangan backup yo'q.

## 6. BLOCKED / INCONCLUSIVE

1. **Celery:** `railway ssh ... "python -m celery -A config.celery_app inspect ping"` → `No module named 'packaging'`. Xizmat Online bo'lsa-da, haqiqiy task consumption tasdiqlanmadi.
2. **Telegram:** real Desktop/Android/iOS Mini App login va notification E2E — haqiqiy client yo'q; `telegram-bot` xizmati Railway'da yo'q; webhook `url_set=false`; `send_message` tasdiqlanmagan.
3. **Visual/accessibility:** rasm kiritish yo'q → baseline, axe-core WCAG 2.2 AA, LCP/CLS/INP, screen-reader **INCONCLUSIVE**. "SHIP" yoki "accessible" deyilmaydi.
4. **Backup:** yuqorida ko'rsatilgandek tasdiqlanmagan.

## 7. Qaror

Kod, testlar, migratsiyalar va deploy to'liq bajarildi va production read-only tekshiruvdan o'tdi. Ammo 4 tashqi tasdiqlash mavjud bo'lmagani uchun **PHASE 22 COMPLETE** deb e'lon qilinmaydi: **PARTIAL / DEPLOYED**.
