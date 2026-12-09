# PHASE 23 — 1-bosqich hisoboti: Geofence + Unified verification + GPS status

Sana: 2026-12-08. Kod bosqichi bajarildi. Har bir bosqich tasdiqi kutilmoqda; keyingi bosqich boshlanmadi.

## Nima o‘zgardi

### Geofence yozish API

- `POST /api/v1/branches/{branch_id}/geofences/` — geofence yaratish. Branch scope faqat URL dan; body orqali `branch`, `employee` kabi maydonlar qabul qilinmaydi.
- `PATCH /api/v1/branches/{branch_id}/geofences/{geofence_id}/` — `name`, `latitude`, `longitude`, `radius_meters`, `is_active` yangilash.
- `POST /api/v1/branches/{branch_id}/policies/` — yangi `AttendancePolicy` versiyasi; eski versiyalar o‘chirilmaydi, `is_active=false` bo‘lib tarix sifatida qoladi.
- Kirish fieldlari serverda tekshiriladi: latitude ±90, longitude ±180, `radius_meters > 0`, `name`, `grace_period_minutes 0..240`, `max_gps_accuracy_meters > 0`, `require_gps`. Noto‘g‘ri turdagi ma’lumot 400.
- RBAC: OWNER har filial; MANAGER faqat `get_manager_branch_ids`; EMPLOYEE 403; cross-branch IDOR 403/404.
- Audit: `geofence.created`, `geofence.updated`, `attendance.policy.updated`.
- Serializerlar: `GeofenceWriteSerializer`, `AttendancePolicyWriteSerializer`. Bu serializerlar faqat yozish; mavjud output serializerlar o‘zgarishsiz.

### `GPSStatus`

`backend/apps/attendance/models.py` ga `GPSStatus` qo‘shildi:

- `VERIFIED_INSIDE`
- `OUTSIDE_GEOFENCE`
- `LOW_ACCURACY`
- `LOCATION_PERMISSION_DENIED`
- `LOCATION_UNAVAILABLE`
- `LOCATION_REVIEW_REQUIRED`

`AttendanceEvent.gps_status` maydoni qo‘shildi va output serializerda `gps_status` ko‘rsatiladi. DB check `attendance_gps_status_valid`. Check-in va check-out accepted eventlarida `VERIFIED_INSIDE` yoziladi. 

### `AttendanceVerification`

Per-event `AttendanceVerification` model qo‘shildi. Unda faqat shaxsni tasdiqlash metadatasi bor, yuz rasmi yoki template emas. Fieldlar:

- `event` OneToOne, `employee`, `branch`
- `verification_status` (`FACE_VERIFIED`, `FACE_FAILED`, `LIVENESS_FAILED`, `LOCATION_VERIFIED`, `LOCATION_FAILED`, `MANUAL_REVIEW`, `VERIFIED`)
- `verification_method` (`GPS`, `FACE_GPS`, `MANUAL`, `TELEGRAM`)
- `face_verification_status` (hozircha `NOT_RUN`, Face bosqichi foydalanuvchi tomonidan skipped)
- `gps_verification_status`
- `reviewed_by`, `reviewed_at`, `review_reason`

`submit_attendance_event` har bir yangi event uchun verification yozuvini atomically yaratadi. Idempotency-key takrori eski eventni qaytaradi va ikkinchi verification yozuvi yaratmaydi.

### Migration

- `backend/apps/attendance/migrations/0002_attendanceverification_attendanceevent_gps_status_and_more.py`

Migration qo‘shimcha (additive), destruktiv operatsiya yo‘q. Mahalliy bazada qo‘llash uchun `migrate` shart. Production’ga qo‘llanmadi.

## Testlar

Yangi `backend/tests/api/test_phase23_verification_api.py`, **13 passed**:

- employee taqiqi;
- manager own-branch create + body injection himoyasi;
- validation;
- cross-branch + IDOR;
- update;
- policy versioning + history preservation + validation + unknown field stripping;
- OWNER scope;
- unified verification creation + idempotency + Face `NOT_RUN`.

To‘liq regression: **364 passed**. `ruff check` va `ruff format --check` toza. `manage.py check` toza. `makemigrations --check` No changes. `spectacular --validate` Errors: 0.

## Hali qilinmagan (keyingi bosqichlar)

- Face verification enrollment / matching / liveness skipped per foydalanuvchi.
- Failed GPS check-in/check-out endi reject qilinmaydi; `OUTSIDE_GEOFENCE`, `LOW_ACCURACY`, `LOCATION_PERMISSION_DENIED`, `LOCATION_UNAVAILABLE`, `LOCATION_REVIEW_REQUIRED` `gps_status` qiymatlari serverda saqlanadi. 
- Event `verification_status=MANUAL_REVIEW`. Mavjud attendance event approve/reject `AttendanceApproval` orqali ishlaydi va `AttendanceVerification.reviewed_by/reviewed_at/review_reason`, `VERIFIED` yoki `LOCATION_FAILED`/`MANUAL_REVIEW` ni yozadi.
- Check-in/check-out `gps_status` kiritish qo‘shildi. `latitude/longitude/gps_accuracy_meters` majburiy emas; agar joylashuv olinmasa `gps_status` yuboriladi. Server `gps_status` qiymatini clientdan emas, GPS qoidalaridan hisoblaydi; `LOCATION_PERMISSION_DENIED` / `LOCATION_UNAVAILABLE` uchun alohida review event yaratiladi.
- Frontend `gps_status`, `GPSStatus` ko‘rsatish, retry va "Joylashuvsiz tekshiruvga yuborish" qo‘shildi.
- Geofence va policy UI hali qo‘shilmadi (keyingi bosqich).

Frontend testlar: **132 passed**. `typecheck`, `lint`, `format`, `build` toza.

**Xulosa:** PHASE 23 to‘liq COMPLETE emas. Faqat 1-bosqich infrastructure va regression tasdiqlangan.
