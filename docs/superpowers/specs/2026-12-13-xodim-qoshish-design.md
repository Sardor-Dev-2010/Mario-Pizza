# Xodim qo'shish - dizayn spetsifikatsiyasi

**Sana:** 2026-12-13 · **Holat:** ko'rib chiqilishi kutilmoqda
**Video-manba:** `/home/SardorDev2010/Downloads/Mario-Pizza.mp4` (HR Pulse demo, 10 modul)
**Qarorlar:** foydalanuvchi bilan kelishilgan (A/A/A/A)

## 1. Maqsad

Videodagi "Xodim qo'shish" oqimini takrorlash: bitta formada xodim, maosh shartnomasi,
ish vaqti/jadval va boshlang'ich bonus yaratiladi. Muvaffaqiyat mezonlari:

1. Formada videodagi maydonlar guruhi bor.
2. Yuborilganda hammasi **atomar** yaratiladi (qisman saqlanish bo'lmaydi).
3. Xatolik yuz bersa dialog ochiq qoladi va sabab ko'rsatiladi.
4. OWNER global, MANAGER faqat o'z filialida ishlay oladi.
5. Telegram taklifi mavjud bo'lsa yuboriladi, bo'lmasa vaqtinchalik parol ko'rsatiladi.

## 2. Forma (frontend)

Bitta dialog, guruhlar tartibi videodek:

| Guruh | Maydonlar | Majburiylik |
|---|---|---|
| Shaxs | Ism va familiya, telefon (+998), qo'shimcha raqam, tug'ilgan sana | Ism, telefon |
| Lavozim | Filial (rol doirasida), lavozim | Filial |
| Ish sharti | Ish vaqti (boshlanish/tugash), ish kunlari (hafta kunlari) | Ikkalasi birga ixtiyoriy |
| To'lov | Oylik maosh (UZS), bonus (UZS, ixtiyoriy) | Maosh ixtiyoriy* |
| Qo'shimcha | Ishga kirgan sana (bugun), izoh | - |

\* Maosh kiritilsa > 0 bo'lishi shart; kiritilmasa faqat xodim yaratiladi.

**Validatsiya:** 9 raqamli telefon, vaqt boshla < tugash, ish kuni tanlanmasa ish vaqti ham bo'sh
bo'lishi kerak, maosh raqam va > 0. Xato maydon yonida ko'rsatiladi (`aria-describedby`),
dialog yopilmaydi.

**Holatlar:** default, yuborilmoqda (tugma `disabled` + spinner), xato (umumiy `role=alert`),
muvaffaqiyat (mavjud parol/taklif ekrani).

**A11y:** har maydon uchun `<label>`, dialog fokus trap, `Escape` yopadi, 44px target.

## 3. Backend (orkestrator)

`POST /api/v1/employees/` kengaytiriladi (ixtiyoriy bloklar):

```json
{
  "full_name": "...", "phone": "...", "branch_id": "...", "position": "...",
  "salary": { "base_salary": "5000000", "currency": "UZS", "salary_type": "MONTHLY" },
  "schedule": { "start": "09:00", "end": "18:00", "weekdays": [1,2,3,4,5] },
  "bonus": { "amount": "500000", "reason": "Boshlang'ich bonus" }
}
```

- Bitta `transaction.atomic()`: `Employee` → `SalaryProfile` (compensation servisi) →
  `EmployeeProfile.work_start/work_end/work_days` → `CompensationAdjustment` (bonus).
  (Implementatsiyada smena shabloni o'rniga profil maydonlari tanlandi: `ShiftTemplate`
  filial darajasida, xodimga bog'lanmaydi.)
- Har bir entity mavjud servis funksiyalari orqali yaratiladi (biznes qoidalar takrorlanmaydi).
- Ixtiyoriy `salary` yo'q bo'lsa xatti-harakat hozirgidek qoladi.
- Filial siyosati to'liq bo'lmasa - aniq xato, hammasi rollback.
- Audit: har yaratilgan entity uchun mavjud `record_audit_event` chaqiruvlari.
- Telegram taklif: mavjud oqim, o'zgarmaydi.

**Ruxsat:** mavjud `visible_*` doirasi. OWNER - hamma filial; MANAGER - biriktirilgan filial;
xodimning rolini esa faqat `manage` darajasi bilan belgilash mumkin. Yangi rol yo'q.

## 4. Ma'lumot oqimi

Forma → `POST /employees/` → tranzaksiya → xodim + maosh + jadval + bonus → javob
(vaqtinchalik parol, taklif URL) → tasdiq ekrani.

## 5. Testlar

- API: hammasi yaratiladi; maosh yiqilsa xodim ham qolmaydi (rollback); MANAGER boshqa filialda 403;
  validation xatolari 400; bonus tasdiqlashgacha oylikka kirmaydi.
- Frontend: maydon validatsiyasi, dialog holatlari, muvaffaqiyat ekrani.
- Regression: mavjud 187 frontend + backend to'plami.

## 6. Doiradan tashqari

- Telefon/chat ID'ni xodimning o'zi bog'lashi.
- Bonusni avtomatik tasdiqlash siyosati (ochiq savol).
- `DESIGN.md` tokenlarini almashtirish: videodan o'lchangan ranglar hozirgi tokenlarga mos
  (`#E8F0F8` vs `#E8F0FF`), shuning uchun o'zgarish taklif qilinmaydi.

## 7. Xavflar va ochiq savollar

1. **Bonus holati:** yaratilganda `DRAFT` bo'lib tasdiqlashni talab qiladi. Avtomatik tasdiqlash
   kerakmi - biznes egasi qarori.
2. **Vaqt zonasi:** ish vaqti filial vaqti bo'yicha saqlanadi (`Branch.timezone`).
3. **Ish vaqti/kunlari** `EmployeeProfile` da saqlanadi; haqiqiy smenalarni generatsiya qilish keyingi bosqichga qoldirildi.
4. Video dizayni bilan farq: layout/hub tuzilishidagi o'zgarishlar keyingi specda.
