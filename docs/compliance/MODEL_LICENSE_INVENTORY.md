# Model license inventory

Manba: foydalanuvchi tomonidan berilgan `THIRD-PARTY SOFTWARE AND MODEL LICENSE REVIEW` hujjati. Bu inventar dastlabki tekshiruv bo‘lib, huquqiy tasdiq emas.

| Model / asset | Manba | Litsenziya | Status |
|---|---|---|---|
| `dlib_face_recognition_resnet_model_v1.dat` | dlib-models | CC0 1.0 | Model-specific verification required |
| `shape_predictor_5_face_landmarks.dat` | dlib-models | CC0 1.0 | Model-specific verification required |
| `shape_predictor_68_face_landmarks.dat` | dlib-models | iBUG 300-W restrictions | Commercial use blocked pending permission |
| MediaPipe model assets | TBD per asset | Asset-specific | Verification required |

## Cheklovlar

- Kutubxona litsenziyasini model litsenziyasi deb hisoblamang.
- `shape_predictor_68_face_landmarks.dat` nomi CC0 degani emas; iBUG 300-W shartlari tijoriy foydalanishni cheklashi mumkin.
- Model fayli qo‘shilganda uning aniq versiyasi, manbasi va checksum qiymati qayd etilishi shart.
- Tasdiqlanmagan model productionga kiritilmaydi.

## Hozirgi holat

Loyihada real model fayli yo‘q. Face adapter mock bo‘lib, u hech qanday biometric template yaratmaydi yoki saqlamaydi. Shuning uchun ushbu inventar hali production model tasdiqini bloklaydi.
