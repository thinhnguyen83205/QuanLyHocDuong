import { useLocation, useNavigate } from "react-router";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  Calendar,
  ClipboardList,
  School,
  QrCode,
  UserCheck,
  Lock,
  FileChartColumn,
  Trophy,
  HeartHandshake,
  Inbox,
  Download,
  Scale,
} from "lucide-react";
import { useState, useEffect } from "react";
import { Sidebar, type SidebarNavItem } from "./Sidebar";
import { Header, headerTitleFromNav } from "./Header";
import { PageTransition } from "./PageTransition";
import { NotificationProvider } from "../context/NotificationContext";
import { api } from "../../lib/api";
import { clearSessionStorage, isSessionExpired } from "../../lib/session";

const menuItems: SidebarNavItem[] = [
  {
    path: "/",
    icon: LayoutDashboard,
    label: "Tổng quan",
    roles: ["ADMIN", "BGH", "TEACHER", "STUDENT", "STAFF", "ACCOUNTANT"],
  },
  { path: "/parent", icon: HeartHandshake, label: "Phụ huynh", roles: ["PARENT"] },
  { path: "/parent/leave", icon: Calendar, label: "Xin nghỉ", roles: ["PARENT"] },
  {
    path: "/leave-inbox",
    icon: Inbox,
    label: "Đơn xin nghỉ",
    roles: ["ADMIN", "BGH", "TEACHER", "STAFF", "ACCOUNTANT"],
  },
  { path: "/parent-accounts", icon: Users, label: "TK phụ huynh", roles: ["ADMIN", "BGH", "STAFF"] },
  {
    path: "/students",
    icon: Users,
    label: "Học sinh",
    roles: ["ADMIN", "BGH", "TEACHER", "STAFF", "ACCOUNTANT"],
  },
  { path: "/teachers", icon: GraduationCap, label: "Giáo viên", roles: ["ADMIN", "BGH"] },
  {
    path: "/classes",
    icon: School,
    label: "Lớp học",
    roles: ["ADMIN", "BGH", "TEACHER", "STAFF", "ACCOUNTANT"],
  },
  { path: "/attendance/scan", icon: UserCheck, label: "Điểm danh", roles: ["TEACHER"] },
  { path: "/attendance/scan", icon: QrCode, label: "Quét QR điểm danh", roles: ["TEACHER"] },
  { path: "/subjects", icon: BookOpen, label: "Môn học", roles: ["ADMIN", "BGH"] },
  {
    path: "/schedule",
    icon: Calendar,
    label: "Thời khóa biểu",
    roles: ["ADMIN", "BGH", "TEACHER", "STUDENT", "STAFF", "ACCOUNTANT"],
  },
  {
    path: "/grades",
    icon: ClipboardList,
    label: "Điểm số",
    roles: ["ADMIN", "BGH", "TEACHER", "STUDENT", "STAFF", "ACCOUNTANT"],
  },
  {
    path: "/grade-appeals",
    icon: Scale,
    label: "Phúc khảo điểm",
    roles: ["STUDENT", "PARENT", "TEACHER", "ADMIN", "BGH"],
  },
  { path: "/export-report", icon: Download, label: "Xuất báo cáo", roles: ["ADMIN", "BGH", "ACCOUNTANT"] },
  { path: "/semester-admin", icon: Lock, label: "Khóa/Tổng kết kỳ", roles: ["ADMIN", "BGH"] },
  {
    path: "/year-results",
    icon: FileChartColumn,
    label: "Báo cáo hợp nhất",
    roles: ["ADMIN", "BGH", "TEACHER", "STAFF", "ACCOUNTANT"],
  },
  {
    path: "/ranking-combined",
    icon: Trophy,
    label: "BXH tổng hợp",
    roles: ["ADMIN", "BGH", "TEACHER", "STUDENT", "STAFF", "ACCOUNTANT"],
  },
];

function isPathAllowed(pathname: string, role: string) {
  if (pathname === "/")
    return ["ADMIN", "BGH", "TEACHER", "STUDENT", "STAFF", "ACCOUNTANT"].includes(role);
  if (pathname === "/student/profile") return role === "STUDENT";
  if (pathname === "/parent" || pathname.startsWith("/parent/")) return role === "PARENT";
  if (pathname === "/leave-inbox") {
    return ["ADMIN", "BGH", "TEACHER", "STAFF", "ACCOUNTANT"].includes(role);
  }
  if (pathname === "/parent-accounts") return role === "ADMIN" || role === "BGH" || role === "STAFF";
  if (pathname === "/export-report") return role === "ADMIN" || role === "BGH" || role === "ACCOUNTANT";
  if (pathname === "/grade-appeals") {
    return ["STUDENT", "PARENT", "TEACHER", "ADMIN", "BGH"].includes(role);
  }
  if (pathname.startsWith("/classes/")) {
    return ["ADMIN", "BGH", "TEACHER", "STAFF", "ACCOUNTANT"].includes(role);
  }
  if (pathname.startsWith("/students/") && pathname.endsWith("/card")) {
    return ["ADMIN", "BGH", "TEACHER", "STAFF", "ACCOUNTANT"].includes(role);
  }
  if (pathname.startsWith("/teachers/") && pathname.endsWith("/card")) {
    return role === "ADMIN" || role === "BGH" || role === "TEACHER";
  }
  const item = menuItems.find((m) => m.path === pathname);
  if (!item) return true;
  return item.roles.includes(role);
}

const Layout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState({
    name: "Đang tải…",
    role: "ADMIN",
    avatar: "https://ui-avatars.com/api/?name=User&background=4F46E5&color=fff",
  });

  useEffect(() => {
    const isLoggedIn = localStorage.getItem("isLoggedIn");
    if ((!isLoggedIn || isSessionExpired()) && location.pathname !== "/login") {
      clearSessionStorage();
      navigate("/login");
      return;
    }
    const name = localStorage.getItem("userName") || "Người dùng";
    const role = localStorage.getItem("userRole") || "ADMIN";
    if (!isPathAllowed(location.pathname, role)) {
      navigate("/", { replace: true });
      return;
    }
    setCurrentUser({
      name,
      role,
      avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=4F46E5&color=fff`,
    });
  }, [location.pathname, navigate]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const isLoggedIn = localStorage.getItem("isLoggedIn");
      if (isLoggedIn && isSessionExpired()) {
        clearSessionStorage();
        navigate("/login");
      }
    }, 30000);
    return () => window.clearInterval(timer);
  }, [navigate]);

  const filteredMenuItems = menuItems.filter((item) => item.roles.includes(currentUser.role));

  const handleLogout = async () => {
    const rt = localStorage.getItem("refreshToken");
    try {
      if (rt) await api.post("auth/logout", { refreshToken: rt });
      else await api.post("auth/logout");
    } catch {
      /* vẫn đăng xuất cục bộ */
    }
    clearSessionStorage();
    navigate("/login");
  };

  const pageTitle = headerTitleFromNav(location.pathname, filteredMenuItems);

  return (
    <NotificationProvider>
      <div className="flex h-screen bg-background">
        <Sidebar
          items={filteredMenuItems}
          currentUser={currentUser}
          profilePath={
            currentUser.role === "STUDENT"
              ? "/student/profile"
              : currentUser.role === "PARENT"
                ? "/parent"
                : undefined
          }
          onLogout={handleLogout}
          mobileOpen={mobileNavOpen}
          onMobileClose={() => setMobileNavOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <Header title={pageTitle} onMenuClick={() => setMobileNavOpen(true)} />
          <main className="flex-1 overflow-y-auto p-6">
            <PageTransition />
          </main>
        </div>
      </div>
    </NotificationProvider>
  );
};

export default Layout;
