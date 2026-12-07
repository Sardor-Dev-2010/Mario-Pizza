/**Authentication API service.*/

import { api } from "./client";
import { endpoints } from "./endpoints";

export interface TelegramLoginRequest {
  init_data: string;
}

export interface TelegramLoginResponse {
  access: string;
  refresh: string;
  user: import("@/types/api").User;
  branch_ids: string[];
}

export interface MeResponse {
  user: import("@/types/api").User;
  branch_ids: string[];
}

export interface RefreshResponse {
  access: string;
  refresh?: string;
}

export const authApi = {
  devLogin: (username: string, password: string) =>
    api.post<TelegramLoginResponse & { dev_login?: boolean }>(
      endpoints.auth.devLogin,
      { username, password },
      { anonymous: true },
    ),
  telegram: (initData: string) =>
    api.post<TelegramLoginResponse>(
      endpoints.auth.telegram,
      { init_data: initData },
      { anonymous: true },
    ),
  phoneRequestOtp: (phone: string) =>
    api.post<{ detail: string; phone: string; expires_in: number }>(
      endpoints.auth.phoneRequest,
      { phone },
      { anonymous: true },
    ),
  phoneVerifyOtp: (phone: string, code: string) =>
    api.post<TelegramLoginResponse>(
      endpoints.auth.phoneVerify,
      { phone, code },
      { anonymous: true },
    ),
  passwordLogin: (phone_number: string, password: string) =>
    api.post<TelegramLoginResponse & { restricted: boolean }>(
      endpoints.auth.passwordLogin,
      { phone_number, password },
      { anonymous: true },
    ),
  firstLoginChange: (new_password: string, confirm_password: string) =>
    api.post<TelegramLoginResponse & { restricted: boolean }>(endpoints.auth.firstLoginChange, {
      new_password,
      confirm_password,
    }),
  me: () => api.get<MeResponse>(endpoints.auth.me),
  refresh: (refresh: string) =>
    api.post<RefreshResponse>(endpoints.auth.refresh, { refresh }, { anonymous: true }),
  logout: (refresh: string) =>
    api.post<void>(endpoints.auth.logout, { refresh }, { anonymous: true }),
};
