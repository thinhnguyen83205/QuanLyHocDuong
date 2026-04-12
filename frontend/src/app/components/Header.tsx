import { motion } from "framer-motion";
import { Menu } from "lucide-react";
import { MotionButton } from "./MotionButton";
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
      <div className="hidden text-sm text-gray-600 sm:block">
        {new Date().toLocaleDateString("vi-VN", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        })}
      </div>
    </header>
  );
}

export function headerTitleFromNav(pathname: string, items: SidebarNavItem[]): string {
  if (pathname.startsWith("/classes/") && pathname !== "/classes") {
    return "Chi tiết lớp & điểm danh";
  }
  return items.find((item) => item.path === pathname)?.label ?? "Hệ thống quản lý trường học";
}
