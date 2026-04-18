import axios from "axios";
import { isSessionExpired, logoutAndRedirect, saveSessionFromToken } from "./session";

/** Chuẩn REST: /api/v1 (Vite proxy /api → backend) */
export const api = axios.create({
  baseURL: "/api/v1/",
  headers: { "Content-Type": "application/json" },
  timeout: 20000,
});

function unwrapEnvelopeBody(body: unknown): unknown {
  if (
    body &&
    typeof body === "object" &&
    (body as { success?: boolean }).success === true &&
    Object.prototype.hasOwnProperty.call(body, "data")
  ) {
    return (body as { data: unknown }).data;
  }
  return body;
}

/** Lấy chuỗi lỗi từ envelope hoặc body gốc (backend thường dùng `message`). */
export function readApiErrorMessage(err: unknown): string | undefined {
  if (!axios.isAxiosError(err)) return undefined;
  const d = err.response?.data;
  if (d == null || typeof d !== "object") return undefined;
  const o = d as Record<string, unknown>;
  if (typeof o.message === "string" && o.message.trim()) return o.message;
  if (typeof o.error === "string" && o.error.trim()) return o.error;
  return undefined;
}

api.interceptors.request.use((config) => {
  const reqUrl = typeof config.url === "string" ? config.url : "";
  const isPublicApi = reqUrl.includes("public/");
  const hasRefresh = Boolean(localStorage.getItem("refreshToken"));
  if (!isPublicApi && isSessionExpired() && !hasRefresh) {
    logoutAndRedirect();
    return Promise.reject(new axios.Cancel("Session expired"));
  }
  const token = localStorage.getItem("accessToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  /** FormData cần boundary tự động — không gửi Content-Type: application/json */
  if (typeof FormData !== "undefined" && config.data instanceof FormData && config.headers) {
    const h = config.headers as { delete?: (key: string) => void; "Content-Type"?: string };
    if (typeof h.delete === "function") {
      h.delete("Content-Type");
    } else {
      delete (config.headers as Record<string, unknown>)["Content-Type"];
    }
  }
  return config;
});

/** Tránh URL tuyệt đối (/foo) làm mất prefix baseURL */
api.interceptors.request.use((config) => {
  if (typeof config.url === "string" && config.url.startsWith("/")) {
    config.url = config.url.replace(/^\/+/, "");
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    if (response.config.responseType === "blob" || response.config.responseType === "arraybuffer") {
      return response;
    }
    const payload = response.data;
    if (
      payload &&
      typeof payload === "object" &&
      (payload as { success?: boolean }).success === true &&
      Object.prototype.hasOwnProperty.call(payload, "data")
    ) {
      response.data = (payload as { data: unknown }).data;
    }
    return response;
  },
  async (error) => {
    if (axios.isAxiosError(error) && error.response?.data && typeof error.response.data === "object") {
      const d = error.response.data as Record<string, unknown>;
      if (d.success === false && typeof d.message === "string" && d.error == null) {
        d.error = d.message;
      }
    }

    const cfg = axios.isAxiosError(error) ? error.config : undefined;
    const reqUrl = typeof cfg?.url === "string" ? cfg.url : "";
    const isPublicApi = reqUrl.includes("public/");
    const skipRefresh = /auth\/(login|refresh|logout)/.test(reqUrl);

    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      cfg &&
      !(cfg as { _retry?: boolean })._retry &&
      !isPublicApi &&
      !skipRefresh
    ) {
      const refreshToken = localStorage.getItem("refreshToken");
      if (refreshToken) {
        (cfg as { _retry?: boolean })._retry = true;
        try {
          const raw = await axios.post<unknown>("/api/v1/auth/refresh", { refreshToken }, {
            headers: { "Content-Type": "application/json" },
            timeout: 15000,
          });
          const inner = unwrapEnvelopeBody(raw.data) as {
            accessToken?: string;
            token?: string;
            refreshToken?: string;
          } | null;
          const access = inner?.accessToken || inner?.token;
          if (!access) {
            logoutAndRedirect();
            return Promise.reject(error);
          }
          localStorage.setItem("accessToken", access);
          saveSessionFromToken(access);
          if (inner?.refreshToken) {
            localStorage.setItem("refreshToken", inner.refreshToken);
          }
          if (typeof cfg.headers === "object" && cfg.headers) {
            (cfg.headers as Record<string, string>).Authorization = `Bearer ${access}`;
          }
          return api.request(cfg);
        } catch {
          /* fall through */
        }
      }
    }

    if (axios.isAxiosError(error) && error.response?.status === 401 && !isPublicApi) {
      logoutAndRedirect();
    }
    return Promise.reject(error);
  }
);
