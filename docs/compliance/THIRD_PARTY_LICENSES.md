# MARIO PIZZA WORKTIME
# THIRD-PARTY SOFTWARE AND MODEL LICENSE REVIEW

**Status:** Preliminary license review — final dependency and model audit required.

## 1. dlib

**Repository:** https://github.com/davisking/dlib

**Library license:** Boost Software License 1.0 (BSL-1.0)

dlib kutubxonasi Boost Software License 1.0 ostida tarqatiladi.

Asosiy shartlar:
- Tijoriy dasturiy mahsulotlarda foydalanish mumkin.
- Kutubxona yoki uning tegishli qismlari tarqatilganda litsenziya va copyright bildirishnomalarini saqlash talab etiladi.
- Kafolat berilmaydi.

Official sources:
- https://github.com/davisking/dlib/blob/master/LICENSE.txt
- https://dlib.net/license.html

### dlib model files

dlib kutubxonasining litsenziyasi va model fayllarining litsenziyasi alohida tekshirilishi kerak.

Quyidagi model fayllari uchun model repository litsenziyasini alohida qayd etish kerak:

- `dlib_face_recognition_resnet_model_v1.dat`
- `shape_predictor_5_face_landmarks.dat`

dlib-models repository CC0 1.0 Universal litsenziyasini taqdim etadi.

Official source:
https://github.com/davisking/dlib-models/blob/master/LICENSE

Muhim cheklov:

`shape_predictor_68_face_landmarks.dat` modelini tijoriy mahsulotga qo‘shishdan oldin alohida tekshirish talab etiladi. Ushbu model bilan bog‘liq iBUG 300-W dataset shartlarida tijoriy foydalanishga cheklov mavjudligi ko‘rsatilgan.

Shuning uchun model faylining nomiga qarab uning CC0 ekanligini taxmin qilish mumkin emas.

## 2. MediaPipe

**Repository:** https://github.com/google-ai-edge/mediapipe

**License:** Apache License 2.0

MediaPipe quyidagi shartlar asosida foydalanilishi mumkin:

- Commercial use.
- Modification.
- Distribution.
- Patent grant.
- Private use.

Majburiy shartlar:
- Tegishli LICENSE matnini saqlash.
- Copyright va attribution bildirishnomalarini saqlash.
- O‘zgartirilgan fayllar haqida tegishli bildirishnomalarni berish.

Official source:
https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE

Muhim:

MediaPipe source code litsenziyasi va uning bilan ishlatiladigan alohida model assetlari, datasetlar yoki uchinchi tomon komponentlari litsenziyasi bir xil bo‘lishi shart emas. Har bir model fayli alohida tekshirilsin.

## 3. Project license inventory

Loyiha uchun quyidagi inventar yuritilsin:

| Component | License | Status |
|---|---|---|
| dlib library | Boost Software License 1.0 | Source verified |
| dlib face recognition model | CC0 1.0 | Model-specific verification required |
| dlib 5-point landmark model | CC0 1.0 | Model-specific verification required |
| dlib 68-point landmark model | iBUG 300-W restrictions | Commercial use blocked pending permission |
| MediaPipe source code | Apache 2.0 | Source verified |
| MediaPipe model assets | Asset-specific | Verification required |

## 4. Required compliance actions

Coding agent quyidagilarni bajarishi kerak:

1. Ishlatilayotgan barcha Python va JavaScript dependencies ro‘yxatini olish.
2. Har bir dependency uchun aniq license metadata yig‘ish.
3. Har bir yuklab olinadigan model faylining manbasini qayd etish.
4. Model faylining aniq versiyasi va checksum qiymatini saqlash.
5. Model license va dataset license farqini tekshirish.
6. Tijoriy foydalanishga ruxsat etilmagan modelni productionga kiritmaslik.
7. Uchinchi tomon litsenziyalarini `THIRD_PARTY_NOTICES.md` faylida jamlash.
8. Dependency yangilanganda litsenziya qayta tekshirilishini ta’minlash.

## 5. Final status

Ushbu hujjat kutubxonalar va model fayllari bo‘yicha dastlabki litsenziya inventaridir.

Bu hujjat barcha transitive dependencies, model assetlari, datasetlar va patent talablariga to‘liq huquqiy clearance berilganini anglatmaydi.

Final approval uchun productionda ishlatiladigan aniq dependency versiyalari va model fayllari tekshirilishi shart.
