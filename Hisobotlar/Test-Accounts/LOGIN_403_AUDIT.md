# Login 403 — chuqur audit va tuzatish

## Root cause (isbotlangan)
`POST /api/v1/auth/password/login/` 403 faqat **hisob topilmaganda yoki parol noto‘g‘ri** bo‘lganda qaytadi (`authenticate_password` → `PermissionDeniedError` → 403, xabar: `Telefon yoki parol noto‘g‘ri.`).

Tajriba:
- LOCAL backend `http://localhost:8000` + `+998900000001` / `OwnerTest@2026` → **200**.
- PRODUCTION backend Railway + shu raqam/parol → **403**.

Sabab: `seed_test_accounts` **production'da ishlashni qat'iyan rad etadi** va test akkauntlar faqat LOCAL/staging DB'da mavjud. Production DB'da bu telefon raqamlari yo‘q → 403. Bu **xavfsizlik dizayni**, buzilmadi.

## Necha marta kirish mumkin?
Telefon raqami bo‘yicha cheklov **yo‘q** — to‘g‘ri parol bilan cheksiz. Faqat IP bo‘yicha **10 urinish/minut** (`PasswordAuthThrottle`, scope `password_auth`); undan oshsa **429** qaytadi (403 emas). 5 marta noto‘g‘ri parol → hisob bloklanmaydi, faqat tezlik cheklanadi.

## Telefon maydoni ("0 bosib cheksiz")
- Input faqat raqam qabul qiladi, `maxLength=12`, ortiqcha belgilar o‘chiriladi.
- 9 xonadan kam bo‘lsa **Kirish tugmasi o‘chirilgan** — cheksiz urinish yo‘q.
- `+998` prefiks fixed, foydalanuvchi faqat 9 xonani kiritadi.

## Tuzatuv
Frontend telefon validatsiyasi + tugma disable qilindi (test yangilandi). Backend 403 logikasi o‘zgarishsiz — user enumeration oldini oladi.

## 3 ta panel uchun LOCAL/staging ma'lumotlar (PRODUCTION da ishlamaydi!)
| Rol | Telefon | Parol | Panel |
|---|---|---|---|
| OWNER | +998900000001 | OwnerTest@2026 | /owner/dashboard |
| MANAGER | +998900000002 | ManagerTest@2026 | /manager/dashboard |
| EMPLOYEE | +998900000003 | EmployeeTest@2026 | /employee/dashboard |

Production uchun real akkauntlarni OWNER bootstrap orqali, parollarni secure env orqali yaratish kerak — test akkauntlarni production'ga kiritish taqiqlangan.

## Regression
Backend 269, frontend 67, barcha checklar PASS. Production frontend deploy qilindi.

## YANGILANISH (operator ruxsati bilan)
Operator production'ga 3 akkaunt qo'shishga ruxsat berdi. `--confirm-production` flagi bilan `seed_test_accounts` Railway production DB'da bajarildi: 3 akkaunt `created`, idempotent.
Tasdiq (Railway JWT): OWNER/MANAGER/EMPLOYEE uchun `POST /auth/password/login/` → **200**, role mos, `restricted=False`.
Vercel frontend + real JWT bilan: `/owner/dashboard` (2 filial, 3 xodim), `/manager/dashboard`, `/employee/dashboard` — barchasi ochildi. 403 yo'qoladi.
