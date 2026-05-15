import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { MotionButton } from "./MotionButton";
import { useNotifications } from "../contexts/NotificationContext";
import { cn } from "./ui/utils";

function formatBellRelative(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const diffMs = Date.now() - d.getTime();
  const diffM = Math.floor(diffMs / 60000);
  if (diffM < 1) return "Vừa xong";
  if (diffM < 60) return `${diffM} phút trước`;
  const diffH = Math.floor(diffM / 60);
  if (diffH < 24) return `${diffH} giờ trước`;
  return d.toLocaleDateString("vi-VN", { day: "numeric", month: "short" });
}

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
        <div
          className="absolute right-0 z-50 mt-2 w-[min(100vw-1.5rem,23rem)] overflow-hidden rounded-2xl border border-gray-200/90 bg-white py-0 shadow-2xl shadow-gray-900/10 ring-1 ring-black/[0.04]"
          role="dialog"
          aria-label="Danh sách thông báo"
        >
          <div className="flex items-center justify-between gap-2 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white px-3 py-2.5 sm:px-4">
            <div>
              <p className="text-sm font-semibold text-gray-900">Thông báo</p>
              <p className="text-[11px] text-gray-500">Lớp &amp; toàn trường</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  socketConnected ? "bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.25)]" : "bg-gray-300",
                )}
                title={socketConnected ? "Đã kết nối realtime" : "Đang ngắt kết nối"}
              />
              {unreadCount > 0 ? (
                <button
                  type="button"
                  className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-200"
                  onClick={() => void markAllRead()}
                >
                  Đọc hết
                </button>
              ) : null}
            </div>
          </div>
          <div className="max-h-[min(22rem,70vh)] overflow-y-auto overscroll-contain">
            {notifications.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-gray-500">Chưa có thông báo</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {notifications.map((n) => (
                  <li key={`${n.scope ?? "class"}-${n.id}`}>
                    <button
                      type="button"
                      className={cn(
                        "w-full px-3 py-3 text-left transition-colors focus-visible:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/30 sm:px-4",
                        !n.read ? "bg-primary/[0.04] hover:bg-primary/[0.07]" : "hover:bg-gray-50/90",
                      )}
                      onClick={() => {
                        if (!n.read) void markRead(n.id, n.scope ?? "class");
                      }}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {n.scope === "school" ? (
                          <span className="rounded-md bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-800">
                            Toàn trường
                          </span>
                        ) : (
                          <span className="rounded-md bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-800">
                            Lớp
                          </span>
                        )}
                        <span className="min-w-0 flex-1 text-sm font-semibold leading-snug text-gray-900">{n.title}</span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-gray-600">{n.message}</p>
                      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-gray-400">
                        <span className="font-medium text-gray-500">{n.senderName}</span>
                        <span aria-hidden>·</span>
                        <span>{formatBellRelative(n.createdAt)}</span>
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
