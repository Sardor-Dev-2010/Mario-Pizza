/**Finance report export and Telegram delivery APIs.*/

import { api } from "./client";
import { API_BASE } from "./client";
import { endpoints } from "./endpoints";
import { coordinateRefresh, getAccess } from "./session";

export interface FinanceReportParams {
  date_from?: string;
  date_to?: string;
}

export const financeApi = {
  sendToTelegram: (params: FinanceReportParams = {}) =>
    api.post<{ status: string }>(endpoints.finance.sendTelegram, params),
  downloadXlsx: async (params: FinanceReportParams = {}): Promise<Blob> => {
    const url = new URL(`${API_BASE}${endpoints.finance.xlsx}`);
    Object.entries(params).forEach(([key, value]) => {
      if (value) url.searchParams.set(key, value);
    });

    const fetchWithToken = () =>
      fetch(url.toString(), {
        headers: { Authorization: `Bearer ${getAccess() ?? ""}` },
      });

    let response = await fetchWithToken();
    if (response.status === 401 && (await coordinateRefresh())) {
      response = await fetchWithToken();
    }
    if (!response.ok) throw new Error("Hisobot yuklab olinmadi.");
    return response.blob();
  },
};
