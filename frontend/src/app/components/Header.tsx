import { motion } from "framer-motion";
import { Menu } from "lucide-react";
import { MotionButton } from "./MotionButton";
import { NotificationBell } from "./NotificationBell";
import type { SidebarNavItem } from "./Sidebar";

export interface HeaderProps {
  title: string;
  onMenuClick?: () => void;
}

export function Header({ title, onMenuClick }: HeaderProps) {
  return (
    <header
      className="flex h-16 shrink-0 items-center justify-between border-b border-gray-200 bg-white px-6"
      style={{ height: 64 }}
    >
      <div className="flex min-w-0 items-center gap-3">
        {onMenuClick ? (
          <MotionButton
            type="button"
            variant="ghost"
            className="md:hidden !p-2"
            onClick={onMenuClick}
            aria-label="Mở menu"
          >
            <Menu className="h-5 w-5" />
          </MotionButton>
        ) : null}
        <motion.h1
          initial={false}
          animate={{ opacity: 1 }}
          className="truncate text-lg font-semibold text-gray-900"
        >
          {title}
        </motion.h1>
      </div>
      <div className="flex items-center gap-2 sm:gap-4">
        <NotificationBell />
        <div className="hidden text-sm text-gray-600 sm:block">
          {new Date().toLocaleDateString("vi-VN", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </div>
      </div>
    </header>
  );
}

export function headerTitleFromNav(pathname: string, items: SidebarNavItem[]): string {
  if (pathname.startsWith("/classes/") && pathname !== "/classes") {
    return "Chi tiết lớp & điểm danh";
  }
  if (pathname === "/attendance/scan") {
    return "Quét QR điểm danh";
  }
  if (/^\/students\/\d+\/card$/.test(pathname)) {
    return "In thẻ học sinh";
  }
  if (/^\/teachers\/\d+\/card$/.test(pathname)) {
    return "In thẻ giáo viên";
  }
  if (pathname === "/student/profile") {
    return "Hồ sơ học sinh";
  }
  if (pathname === "/parent") return "Phụ huynh";
  if (pathname === "/parent/leave") return "Xin nghỉ";
  if (pathname === "/leave-inbox") return "Đơn xin nghỉ";
  if (pathname === "/parent-accounts") return "Tài khoản phụ huynh";
  if (pathname === "/export-report") return "Xuất báo cáo";
  if (pathname === "/grade-appeals") return "Phúc khảo điểm";
  return items.find((item) => item.path === pathname)?.label ?? "Hệ thống quản lý trường học";
}
