import axios from "axios";
import { isSessionExpired, logoutAndRedirect } from "./session";

/** Proxy Vite → http://localhost:3000 (backend) */
export const api = axios.create({
  baseURL: "/api/",
  headers: { "Content-Type": "application/json" },
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const reqUrl = typeof config.url === "string" ? config.url : "";
  const isPublicApi = reqUrl.includes("public/");
  if (!isPublicApi && isSessionExpired()) {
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

/** Tránh URL tuyệt đối (/foo) làm mất prefix /api/ của axios */
api.interceptors.request.use((config) => {
  if (typeof config.url === "string" && config.url.startsWith("/")) {
    config.url = config.url.replace(/^\/+/, "");
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const reqUrl = axios.isAxiosError(error) ? error.config?.url || "" : "";
    const isPublicApi = reqUrl.includes("public/");
    if (axios.isAxiosError(error) && error.response?.status === 401 && !isPublicApi) {
      logoutAndRedirect();
    }
    return Promise.reject(error);
  }
);
