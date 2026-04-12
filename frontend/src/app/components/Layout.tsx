import { useLocation, useNavigate } from "react-router";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  Calendar,
  ClipboardList,
  School,
} from "lucide-react";
import { useState, useEffect } from "react";
import { Sidebar, type SidebarNavItem } from "./Sidebar";
import { Header, headerTitleFromNav } from "./Header";
import { PageTransition } from "./PageTransition";

const menuItems: SidebarNavItem[] = [
  { path: "/", icon: LayoutDashboard, label: "Tổng quan", roles: ["ADMIN", "TEACHER", "STUDENT"] },
  { path: "/students", icon: Users, label: "Học sinh", roles: ["ADMIN", "TEACHER"] },
  { path: "/teachers", icon: GraduationCap, label: "Giáo viên", roles: ["ADMIN"] },
  { path: "/classes", icon: School, label: "Lớp học", roles: ["ADMIN", "TEACHER"] },
  { path: "/subjects", icon: BookOpen, label: "Môn học", roles: ["ADMIN"] },
  { path: "/schedule", icon: Calendar, label: "Thời khóa biểu", roles: ["ADMIN", "TEACHER", "STUDENT"] },
  { path: "/grades", icon: ClipboardList, label: "Điểm số", roles: ["ADMIN", "TEACHER", "STUDENT"] },
];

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
    if (!isLoggedIn && location.pathname !== "/login") {
      navigate("/login");
      return;
    }
    const name = localStorage.getItem("userName") || "Người dùng";
    const role = localStorage.getItem("userRole") || "ADMIN";
    setCurrentUser({
      name,
      role,
      avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=4F46E5&color=fff`,
    });
  }, [location.pathname, navigate]);

  const filteredMenuItems = menuItems.filter((item) => item.roles.includes(currentUser.role));

  const handleLogout = () => {
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("userRole");
    localStorage.removeItem("userName");
    localStorage.removeItem("userEmail");
    navigate("/login");
  };

  const pageTitle = headerTitleFromNav(location.pathname, filteredMenuItems);

  return (
    <div className="flex h-screen bg-background">
      <Sidebar
        items={filteredMenuItems}
        currentUser={currentUser}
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
  );
};

export default Layout;
