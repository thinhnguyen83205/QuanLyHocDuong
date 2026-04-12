import { Outlet, Link, useLocation, useNavigate } from "react-router";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  Calendar,
  ClipboardList,
  School,
  LogOut,
  Menu,
  X
} from "lucide-react";
import { useState, useEffect } from "react";

const Layout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [currentUser, setCurrentUser] = useState({
    name: "Nguyễn Văn A",
    role: "ADMIN",
    avatar: "https://ui-avatars.com/api/?name=Nguyen+Van+A&background=3b82f6&color=fff"
  });

  useEffect(() => {
    // Kiểm tra authentication
    const isLoggedIn = localStorage.getItem("isLoggedIn");
    if (!isLoggedIn && location.pathname !== "/login") {
      navigate("/login");
    }
  }, [location, navigate]);

  const menuItems = [
    { path: "/", icon: LayoutDashboard, label: "Tổng quan", roles: ["ADMIN", "TEACHER", "STUDENT"] },
    { path: "/students", icon: Users, label: "Học sinh", roles: ["ADMIN", "TEACHER"] },
    { path: "/teachers", icon: GraduationCap, label: "Giáo viên", roles: ["ADMIN"] },
    { path: "/classes", icon: School, label: "Lớp học", roles: ["ADMIN", "TEACHER"] },
    { path: "/subjects", icon: BookOpen, label: "Môn học", roles: ["ADMIN"] },
    { path: "/schedule", icon: Calendar, label: "Thời khóa biểu", roles: ["ADMIN", "TEACHER", "STUDENT"] },
    { path: "/grades", icon: ClipboardList, label: "Điểm số", roles: ["ADMIN", "TEACHER", "STUDENT"] },
  ];

  const filteredMenuItems = menuItems.filter(item =>
    item.roles.includes(currentUser.role)
  );

  const handleLogout = () => {
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("userRole");
    navigate("/login");
  };

  const getRoleBadgeColor = (role: string) => {
    switch(role) {
      case "ADMIN": return "bg-purple-100 text-purple-700";
      case "TEACHER": return "bg-blue-100 text-blue-700";
      case "STUDENT": return "bg-green-100 text-green-700";
      default: return "bg-gray-100 text-gray-700";
    }
  };

  const getRoleLabel = (role: string) => {
    switch(role) {
      case "ADMIN": return "Quản trị viên";
      case "TEACHER": return "Giáo viên";
      case "STUDENT": return "Học sinh";
      default: return role;
    }
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside
        className={`${
          isSidebarOpen ? "w-64" : "w-20"
        } bg-white border-r border-gray-200 transition-all duration-300 flex flex-col`}
      >
        {/* Logo */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-gray-200">
          {isSidebarOpen ? (
            <>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
                  <School className="w-5 h-5 text-white" />
                </div>
                <span className="font-semibold text-gray-800">EduManage</span>
              </div>
              <button
                onClick={() => setIsSidebarOpen(false)}
                className="p-1 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </>
          ) : (
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="p-1 hover:bg-gray-100 rounded-lg mx-auto"
            >
              <Menu className="w-5 h-5 text-gray-500" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {filteredMenuItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;

            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                  isActive
                    ? "bg-blue-50 text-blue-600"
                    : "text-gray-700 hover:bg-gray-50"
                } ${!isSidebarOpen && "justify-center"}`}
                title={!isSidebarOpen ? item.label : ""}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                {isSidebarOpen && <span className="text-sm font-medium">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* User Profile */}
        <div className="p-4 border-t border-gray-200">
          {isSidebarOpen ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-10 h-10 rounded-full"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {currentUser.name}
                  </p>
                  <span className={`inline-block px-2 py-0.5 text-xs rounded-full ${getRoleBadgeColor(currentUser.role)}`}>
                    {getRoleLabel(currentUser.role)}
                  </span>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Đăng xuất
              </button>
            </div>
          ) : (
            <button
              onClick={handleLogout}
              className="w-full p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              title="Đăng xuất"
            >
              <LogOut className="w-5 h-5 mx-auto" />
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6">
          <h1 className="text-xl font-semibold text-gray-800">
            {filteredMenuItems.find(item => item.path === location.pathname)?.label || "Hệ thống quản lý trường học"}
          </h1>
          <div className="flex items-center gap-4">
            <div className="text-sm text-gray-600">
              {new Date().toLocaleDateString("vi-VN", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric"
              })}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
