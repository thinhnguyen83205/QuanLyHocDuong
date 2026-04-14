import { Link, useLocation } from "react-router";
import { motion } from "framer-motion";
import { LogOut, School } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "./ui/utils";

export interface SidebarNavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  roles: string[];
}

export interface SidebarProps {
  items: SidebarNavItem[];
  currentUser: { name: string; role: string; avatar: string };
  profilePath?: string;
  onLogout: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

function roleBadgeClass(role: string) {
  switch (role) {
    case "ADMIN":
      return "bg-primary/10 text-primary";
    case "TEACHER":
      return "bg-sky-100 text-sky-700";
    case "STUDENT":
      return "bg-emerald-100 text-emerald-700";
    default:
      return "bg-gray-100 text-gray-700";
  }
}

function roleLabel(role: string) {
  switch (role) {
    case "ADMIN":
      return "Quản trị viên";
    case "TEACHER":
      return "Giáo viên";
    case "STUDENT":
      return "Học sinh";
    default:
      return role;
  }
}

export function Sidebar({ items, currentUser, profilePath, onLogout, mobileOpen, onMobileClose }: SidebarProps) {
  const location = useLocation();

  const aside = (
    <aside
      className={cn(
        "flex h-full w-[256px] shrink-0 flex-col border-r border-gray-200 bg-white",
        "max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 max-md:shadow-2xl max-md:transition-transform max-md:duration-300",
        !mobileOpen && "max-md:-translate-x-full"
      )}
    >
      <div
        className="flex h-16 shrink-0 items-center gap-2 border-b border-gray-200 px-6"
        style={{ height: 64 }}
      >
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary shadow-sm">
          <School className="h-5 w-5 text-primary-foreground" />
        </div>
        <span className="font-semibold tracking-tight text-gray-900">EduManage</span>
      </div>

      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-6">
        {items.map((item) => {
          const Icon = item.icon;
          const active =
            location.pathname === item.path ||
            (item.path === "/classes" && location.pathname.startsWith("/classes/"));
          return (
            <motion.div key={item.path} whileHover={{ x: 2 }} transition={{ type: "spring", stiffness: 400, damping: 30 }}>
              <Link
                to={item.path}
                onClick={onMobileClose}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-gray-700 hover:bg-gray-50"
                )}
              >
                <Icon className="h-5 w-5 shrink-0" />
                {item.label}
              </Link>
            </motion.div>
          );
        })}
      </nav>

      <div className="border-t border-gray-200 p-6">
        <div className="mb-4 flex items-center gap-3">
          {profilePath ? (
            <Link to={profilePath} onClick={onMobileClose} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 hover:bg-gray-50">
              <img src={currentUser.avatar} alt="" className="h-10 w-10 rounded-full object-cover ring-2 ring-gray-100" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-gray-900">{currentUser.name}</p>
                <span className={cn("mt-0.5 inline-block rounded-full px-2 py-0.5 text-xs", roleBadgeClass(currentUser.role))}>
                  {roleLabel(currentUser.role)}
                </span>
              </div>
            </Link>
          ) : (
            <>
              <img src={currentUser.avatar} alt="" className="h-10 w-10 rounded-full object-cover ring-2 ring-gray-100" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-gray-900">{currentUser.name}</p>
                <span className={cn("mt-0.5 inline-block rounded-full px-2 py-0.5 text-xs", roleBadgeClass(currentUser.role))}>
                  {roleLabel(currentUser.role)}
                </span>
              </div>
            </>
          )}
        </div>
        <motion.button
          type="button"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
          onClick={onLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
        >
          <LogOut className="h-4 w-4" />
          Đăng xuất
        </motion.button>
      </div>
    </aside>
  );

  return (
    <>
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Đóng menu"
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={onMobileClose}
        />
      ) : null}
      {aside}
    </>
  );
}
