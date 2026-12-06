/**Telegram Mini App integration.

The SDK is initialized once. Raw `initData` is the ONLY authentication proof sent to the
backend; `initDataUnsafe` is never used as proof. In a plain browser we expose a clear
development fallback that is explicitly NOT Telegram-authenticated.
*/

import { backButton, init, initData, miniApp, themeParams, viewport } from "@tma.js/sdk";

export type SafeArea = { top: number; right: number; bottom: number; left: number };

export interface TelegramContext {
  isTelegram: boolean;
  initDataRaw: string | null;
  safeArea: SafeArea;
  theme: { background: string | null; text: string | null; button: string | null };
}

let context: TelegramContext | null = null;
let cleanup: (() => void) | null = null;
let backHandler: (() => void) | null = null;

export function initializeTelegram(): TelegramContext {
  if (context) return context;

  let isTelegram = false;
  let raw: string | null = null;
  try {
    cleanup = init();
    isTelegram = window.location.search.includes("tgWebApp") || Boolean(window.Telegram?.WebApp);
    if (isTelegram) {
      initData.restore();
      raw = initData.raw() || null;
      miniApp.ready();
      try {
        viewport.expand();
      } catch {
        /* unsupported */
      }
      if (backButton.isSupported()) {
        backButton.mount();
        backButton.onClick(() => backHandler?.() ?? window.history.back());
      }
    }
  } catch {
    // Unsupported environment: fall back to browser mode, never fake Telegram identity.
    raw = null;
  }

  context = {
    isTelegram,
    initDataRaw: raw,
    safeArea: readSafeArea(),
    theme: {
      background: tryRead(() => themeParams.bgColor() ?? null),
      text: tryRead(() => themeParams.textColor() ?? null),
      button: tryRead(() => themeParams.buttonColor() ?? null),
    },
  };
  return context;
}

function readSafeArea(): SafeArea {
  try {
    return viewport.safeAreaInsets?.() ?? { top: 0, right: 0, bottom: 0, left: 0 };
  } catch {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }
}

function tryRead<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}

export function getTelegramContext(): TelegramContext {
  if (!context) initializeTelegram();
  return context!;
}

export function getInitData(): string | null {
  return getTelegramContext().initDataRaw;
}

export function isInsideTelegram(): boolean {
  return getTelegramContext().isTelegram;
}

export function setBackHandler(handler: (() => void) | null): void {
  backHandler = handler;
  if (!context?.isTelegram) return;
  try {
    if (handler) backButton.show();
    else backButton.hide();
  } catch {
    // Back button unsupported.
  }
}

export function disposeTelegram(): void {
  cleanup?.();
  cleanup = null;
  context = null;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: { initData?: string } };
  }
}
