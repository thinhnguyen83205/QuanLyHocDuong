import { disconnectNotificationSocket } from "./notificationSocket";

const SESSION_KEYS = [
  "isLoggedIn",
  "userRole",
  "userName",
  "userEmail",
  "userId",
  "studentCode",
  "accessToken",
  "refreshToken",
  "authExpiresAt",
] as const;

export function clearSessionStorage() {
  disconnectNotificationSocket();
  SESSION_KEYS.forEach((k) => localStorage.removeItem(k));
}

export function saveSessionFromToken(token?: string) {
  if (!token) {
    localStorage.removeItem("authExpiresAt");
    return;
  }
  try {
    const payloadRaw = token.split(".")[1];
    const payload = JSON.parse(atob(payloadRaw)) as { exp?: number };
    if (payload.exp) {
      localStorage.setItem("authExpiresAt", String(payload.exp * 1000));
      return;
    }
  } catch {
    // Ignore decode errors and fall back (access token mặc định ~15 phút).
  }
  localStorage.setItem("authExpiresAt", String(Date.now() + 15 * 60 * 1000));
}

export function isSessionExpired() {
  const expiresAt = Number(localStorage.getItem("authExpiresAt") || 0);
  return Boolean(expiresAt) && Date.now() >= expiresAt;
}

export function logoutAndRedirect() {
  clearSessionStorage();
  if (window.location.pathname !== "/login") {
    window.location.href = "/login";
  }
}
