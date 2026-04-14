import axios from "axios";
import { isSessionExpired, logoutAndRedirect } from "./session";

/** Proxy Vite → http://localhost:3000 (backend) */
export const api = axios.create({
  baseURL: "/api/",
  headers: { "Content-Type": "application/json" },
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  if (isSessionExpired()) {
    logoutAndRedirect();
    return Promise.reject(new axios.Cancel("Session expired"));
  }
  const token = localStorage.getItem("accessToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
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
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      logoutAndRedirect();
    }
    return Promise.reject(error);
  }
);
