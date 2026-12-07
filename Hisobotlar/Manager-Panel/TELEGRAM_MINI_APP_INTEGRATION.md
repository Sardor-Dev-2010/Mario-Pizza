# Telegram Mini App — Manager
SDK @tma.js/sdk: ready(), expand(), BackButton, theme, viewport, safe area implemented. Raw initData only; initDataUnsafe never used as proof.
Production chain verified with correctly signed real-format initData: login 200, JWT, /auth/me 200, refresh 200 rotated. Official HMAC (WebAppData derived key + line-feed data-check-string) fixed in Phase-16/18.
Manager redirect /manager/dashboard; RolePanelGuard blocks cross-panel.
Real Telegram Desktop/Android/iOS: BLOCKED (no client available). Telegram WebApp URL HTTPS configured. No external dashboard needed.
