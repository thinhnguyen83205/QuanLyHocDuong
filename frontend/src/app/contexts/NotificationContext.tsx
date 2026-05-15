import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "../../lib/api";
import { disconnectNotificationSocket, getNotificationSocket } from "../../lib/notificationSocket";

export type NotificationScope = "class" | "school";

export type NotificationItem = {
  scope?: NotificationScope;
  id: number;
  classId?: number;
  title: string;
  message: string;
  senderUserId: number;
  senderName: string;
  createdAt: string;
  read: boolean;
};

function itemScope(n: NotificationItem): NotificationScope {
  return n.scope ?? "class";
}

type NotificationContextValue = {
  notifications: NotificationItem[];
  unreadCount: number;
  socketConnected: boolean;
  refresh: () => Promise<void>;
  markRead: (id: number, scope?: NotificationScope) => Promise<void>;
  markAllRead: () => Promise<void>;
};

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error("useNotifications must be used within NotificationProvider");
  }
  return ctx;
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [socketConnected, setSocketConnected] = useState(false);

  const refresh = useCallback(async () => {
    const role = localStorage.getItem("userRole") || "";
    if (role !== "STUDENT") return;
    try {
      const [{ data: list }, { data: uc }] = await Promise.all([
        api.get<NotificationItem[]>("notifications"),
        api.get<{ count: number }>("notifications/unread-count"),
      ]);
      const normalized = (Array.isArray(list) ? list : []).map((n) => ({
        ...n,
        scope: itemScope(n),
      }));
      setNotifications(normalized);
      setUnreadCount(typeof uc?.count === "number" ? uc.count : 0);
    } catch {
      /* keep previous */
    }
  }, []);

  const markRead = useCallback(async (id: number, scope: NotificationScope = "class") => {
    try {
      if (scope === "school") {
        await api.patch(`school-notifications/${id}/read`);
      } else {
        await api.patch(`notifications/${id}/read`);
      }
      setNotifications((prev) =>
        prev.map((n) => (itemScope(n) === scope && n.id === id ? { ...n, read: true } : n)),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      /* giữ UI ổn định khi token hết hạn / offline */
    }
  }, []);

  const markAllRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.read);
    for (const n of unread) {
      const s = itemScope(n);
      try {
        if (s === "school") {
          await api.patch(`school-notifications/${n.id}/read`);
        } else {
          await api.patch(`notifications/${n.id}/read`);
        }
      } catch {
        /* continue */
      }
    }
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
  }, [notifications]);

  useEffect(() => {
    const logged = localStorage.getItem("isLoggedIn") === "true";
    const token = localStorage.getItem("accessToken");
    const role = localStorage.getItem("userRole") || "";
    if (!logged || !token) {
      return undefined;
    }

    const sock = getNotificationSocket();

    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);

    const onClassNew = (payload: NotificationItem) => {
      const row: NotificationItem = { ...payload, scope: "class", read: false };
      setNotifications((prev) => {
        if (prev.some((n) => itemScope(n) === "class" && n.id === row.id)) return prev;
        return [row, ...prev].slice(0, 100);
      });
      setUnreadCount((c) => c + 1);
    };

    const onSchoolNew = (payload: NotificationItem) => {
      const row: NotificationItem = { ...payload, scope: "school", read: false };
      setNotifications((prev) => {
        if (prev.some((n) => itemScope(n) === "school" && n.id === row.id)) return prev;
        return [row, ...prev].slice(0, 100);
      });
      setUnreadCount((c) => c + 1);
    };

    const onClassDeleted = (payload: { id?: number; scope?: string }) => {
      if (payload?.scope === "school") return;
      const id = Number(payload?.id);
      if (!Number.isInteger(id) || id < 1) return;
      let wasUnread = false;
      setNotifications((prev) => {
        const hit = prev.find((n) => itemScope(n) === "class" && n.id === id);
        wasUnread = Boolean(hit && !hit.read);
        return prev.filter((n) => !(itemScope(n) === "class" && n.id === id));
      });
      if (wasUnread) setUnreadCount((c) => Math.max(0, c - 1));
    };

    const onSchoolDeleted = (payload: { id?: number; scope?: string }) => {
      const id = Number(payload?.id);
      if (!Number.isInteger(id) || id < 1) return;
      let wasUnread = false;
      setNotifications((prev) => {
        const hit = prev.find((n) => itemScope(n) === "school" && n.id === id);
        wasUnread = Boolean(hit && !hit.read);
        return prev.filter((n) => !(itemScope(n) === "school" && n.id === id));
      });
      if (wasUnread) setUnreadCount((c) => Math.max(0, c - 1));
    };

    const onExportReady = (p: { jobId?: string }) => {
      window.dispatchEvent(new CustomEvent("qlh:export-ready", { detail: p }));
    };
    const onExportFailed = (p: unknown) => {
      window.dispatchEvent(new CustomEvent("qlh:export-failed", { detail: p }));
    };
    const onGradeAppeal = () => {
      window.dispatchEvent(new CustomEvent("qlh:grade-appeal"));
    };

    sock.on("connect", onConnect);
    sock.on("disconnect", onDisconnect);
    sock.on("export:ready", onExportReady);
    sock.on("export:failed", onExportFailed);
    sock.on("grade-appeal:new", onGradeAppeal);
    sock.on("grade-appeal:updated", onGradeAppeal);
    if (role === "STUDENT") {
      sock.on("notification:new", onClassNew);
      sock.on("notification:deleted", onClassDeleted);
      sock.on("school-notification:new", onSchoolNew);
      sock.on("school-notification:deleted", onSchoolDeleted);
    }

    void (async () => {
      if (role === "STUDENT") await refresh();
      sock.connect();
    })();

    return () => {
      sock.off("connect", onConnect);
      sock.off("disconnect", onDisconnect);
      sock.off("export:ready", onExportReady);
      sock.off("export:failed", onExportFailed);
      sock.off("grade-appeal:new", onGradeAppeal);
      sock.off("grade-appeal:updated", onGradeAppeal);
      sock.off("notification:new", onClassNew);
      sock.off("notification:deleted", onClassDeleted);
      sock.off("school-notification:new", onSchoolNew);
      sock.off("school-notification:deleted", onSchoolDeleted);
      disconnectNotificationSocket();
      setSocketConnected(false);
    };
  }, [refresh]);

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      socketConnected,
      refresh,
      markRead,
      markAllRead,
    }),
    [notifications, unreadCount, socketConnected, refresh, markRead, markAllRead],
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}
