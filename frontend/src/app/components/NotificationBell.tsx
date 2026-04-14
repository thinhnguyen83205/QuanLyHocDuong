import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { MotionButton } from "./MotionButton";
import { useNotifications } from "../context/NotificationContext";

function NotificationBellInner() {
  const { notifications, unreadCount, socketConnected, markRead, markAllRead, refresh } = useNotifications();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  return (
    <div className="relative" ref={panelRef}>
      <MotionButton
        type="button"
        variant="ghost"
        className="relative !p-2"
        aria-label="Thông báo"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) void refresh();
        }}
      >
        <Bell className="h-5 w-5 text-gray-700" />
        {unreadCount > 0 ? (
          <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </MotionButton>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-[min(100vw-2rem,22rem)] rounded-xl border border-gray-200 bg-white py-2 shadow-xl">
          <div className="flex items-center justify-between border-b border-gray-100 px-3 pb-2">
            <p className="text-sm font-semibold text-gray-900">Thông báo lớp</p>
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${socketConnected ? "bg-emerald-500" : "bg-gray-300"}`}
                title={socketConnected ? "Đã kết nối realtime" : "Đang ngắt kết nối"}
              />
              {unreadCount > 0 ? (
                <button
                  type="button"
                  className="text-xs font-medium text-primary hover:underline"
                  onClick={() => void markAllRead()}
                >
                  Đọc hết
                </button>
              ) : null}
            </div>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-gray-500">Chưa có thông báo</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {notifications.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      className={`w-full px-3 py-2.5 text-left transition-colors hover:bg-gray-50 ${
                        !n.read ? "bg-primary/[0.04]" : ""
                      }`}
                      onClick={() => {
                        if (!n.read) void markRead(n.id);
                      }}
                    >
                      <p className="text-sm font-medium text-gray-900">{n.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-gray-600">{n.message}</p>
                      <p className="mt-1 text-[11px] text-gray-400">
                        {n.senderName} · {new Date(n.createdAt).toLocaleString("vi-VN")}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function NotificationBell() {
  const [role, setRole] = useState(() => (typeof localStorage !== "undefined" ? localStorage.getItem("userRole") || "" : ""));

  useEffect(() => {
    setRole(localStorage.getItem("userRole") || "");
  }, []);

  if (role !== "STUDENT") {
    return null;
  }

  return <NotificationBellInner />;
}
