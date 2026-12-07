# Telegram Mini App
SDK `@tma.js/sdk` initialized; raw `initData` only; `initDataUnsafe` never used as proof. WebApp ready/expand/back button/theme/safe-area implemented.
Production chain (correctly signed real-format initData): login 200 (access+refresh, role EMPLOYEE) → /auth/me 200 → refresh 200 rotated → /auth/me 200. Real Telegram Desktop/Android/iOS client: BLOCKED (not available). Real client E2E not claimed PASS.
Bot: aiogram3 `/start`,`/help`,`/profile`, WebApp button, sync_to_async ORM; local real getMe + polling verified (`@MarioPizzaWorktimeBot`). Railway telegram-bot service: BLOCKED (free-plan resource limit). Polling/webhook not both.
