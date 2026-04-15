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
} from "lucide-react";
import { useState, useEffect } from "react";
import { Sidebar, type SidebarNavItem } from "./Sidebar";
import { Header, headerTitleFromNav } from "./Header";
import { PageTransition } from "./PageTransition";
import { NotificationProvider } from "../context/NotificationContext";
import { clearSessionStorage, isSessionExpired } from "../../lib/session";

const menuItems: SidebarNavItem[] = [
  { path: "/", icon: LayoutDashboard, label: "Tổng quan", roles: ["ADMIN", "TEACHER", "STUDENT"] },
  { path: "/students", icon: Users, label: "Học sinh", roles: ["ADMIN", "TEACHER"] },
  { path: "/teachers", icon: GraduationCap, label: "Giáo viên", roles: ["ADMIN"] },
  { path: "/classes", icon: School, label: "Lớp học", roles: ["ADMIN", "TEACHER"] },
  { path: "/attendance/scan", icon: QrCode, label: "Quét QR điểm danh", roles: ["TEACHER"] },
  { path: "/subjects", icon: BookOpen, label: "Môn học", roles: ["ADMIN"] },
  { path: "/schedule", icon: Calendar, label: "Thời khóa biểu", roles: ["ADMIN", "TEACHER", "STUDENT"] },
  { path: "/grades", icon: ClipboardList, label: "Điểm số", roles: ["ADMIN", "TEACHER", "STUDENT"] },
];

function isPathAllowed(pathname: string, role: string) {
  if (pathname === "/") return true;
  if (pathname === "/student/profile") return role === "STUDENT";
  if (pathname.startsWith("/classes/")) return role === "ADMIN" || role === "TEACHER";
  if (pathname.startsWith("/students/") && pathname.endsWith("/card")) return role === "ADMIN" || role === "TEACHER";
  if (pathname.startsWith("/teachers/") && pathname.endsWith("/card")) return role === "ADMIN" || role === "TEACHER";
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

  const handleLogout = () => {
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
          profilePath={currentUser.role === "STUDENT" ? "/student/profile" : undefined}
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
