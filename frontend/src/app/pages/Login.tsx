import { useState, useEffect, type FormEvent } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router";
import { School, Mail, Lock, Eye, EyeOff } from "lucide-react";
import { MotionButton } from "../components/MotionButton";
import axios from "axios";
import { api } from "../../lib/api";

const Login = () => {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    role: "ADMIN"
  });
  const [error, setError] = useState("");

  useEffect(() => {
    if (localStorage.getItem("isLoggedIn")) navigate("/", { replace: true });
  }, [navigate]);

  /** Chỉ dùng khi không gọi được API (offline demo) */
  const demoAccounts = [
    { email: "admin@school.edu.vn", password: "admin123", role: "ADMIN", name: "Quản trị viên" },
    { email: "teacher@school.edu.vn", password: "teacher123", role: "TEACHER", name: "Nguyễn Văn An" },
    { email: "student@school.edu.vn", password: "student123", role: "STUDENT", name: "Nguyễn Văn An" },
  ];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    try {
      const { data } = await api.post<{ ok: boolean; role: string; name: string; email?: string }>(
        "auth/login",
        {
          email: formData.email,
          password: formData.password,
        }
      );
      if (data?.ok) {
        localStorage.setItem("isLoggedIn", "true");
        localStorage.setItem("userRole", data.role);
        localStorage.setItem("userName", data.name);
        localStorage.setItem("userEmail", data.email || formData.email.trim());
        navigate("/");
        return;
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        const msg = (err.response.data as { error?: string })?.error;
        setError(msg || "Email hoặc mật khẩu không chính xác");
        return;
      }
      if (axios.isAxiosError(err) && (err.code === "ERR_NETWORK" || err.message === "Network Error")) {
        /* thử tài khoản demo cục bộ */
      } else if (axios.isAxiosError(err)) {
        const msg = (err.response?.data as { error?: string } | undefined)?.error;
        setError(msg || "Đăng nhập thất bại — kiểm tra backend.");
        return;
      }
    }

    const account = demoAccounts.find(
      (acc) => acc.email === formData.email && acc.password === formData.password
    );

    if (account) {
      localStorage.setItem("isLoggedIn", "true");
      localStorage.setItem("userRole", account.role);
      localStorage.setItem("userName", account.name);
      localStorage.setItem("userEmail", account.email);
      navigate("/");
    } else {
      setError("Email hoặc mật khẩu không chính xác (hoặc backend chưa chạy — thử tài khoản demo khi mất mạng API).");
    }
  };

  const handleDemoLogin = (account: typeof demoAccounts[0]) => {
    setFormData({
      email: account.email,
      password: account.password,
      role: account.role
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#F9FAFB] via-white to-indigo-50 p-6">
      <div className="grid w-full max-w-6xl items-center gap-6 lg:grid-cols-2">
        {/* Left Side - Branding */}
        <div className="hidden lg:block">
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-indigo-700 shadow-lg">
                <School className="h-9 w-9 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">EduManage</h1>
                <p className="text-gray-600">Hệ thống quản lý trường học</p>
              </div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border border-gray-100 bg-white p-8 shadow-md"
            >
              <h2 className="text-xl font-semibold text-gray-800 mb-4">
                Quản lý toàn diện mọi hoạt động nhà trường
              </h2>
              <ul className="space-y-3">
                {[
                  "Quản lý học sinh, giáo viên hiệu quả",
                  "Theo dõi điểm số, kết quả học tập",
                  "Lập thời khóa biểu tự động",
                  "Báo cáo, thống kê chi tiết",
                  "Giao diện thân thiện, dễ sử dụng"
                ].map((feature, index) => (
                  <li key={index} className="flex items-center gap-3 text-gray-700">
                    <div className="h-2 w-2 rounded-full bg-primary" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </motion.div>

            <div className="rounded-2xl bg-gradient-to-r from-primary to-indigo-600 p-8 text-white shadow-md">
              <p className="text-lg font-medium mb-2">
                "Giải pháp quản lý số hóa toàn diện cho các trường Tiểu học, THCS và THPT"
              </p>
              <p className="text-sm text-indigo-100">
                Được tin dùng bởi hơn 500+ trường học trên toàn quốc
              </p>
            </div>
          </div>
        </div>

        {/* Right Side - Login Form */}
        <motion.div
          className="mx-auto w-full max-w-md"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, duration: 0.25 }}
        >
          <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-md">
            <div className="mb-8 text-center">
              <div className="mb-4 lg:hidden">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-indigo-700 shadow-lg">
                  <School className="h-9 w-9 text-white" />
                </div>
              </div>
              <h2 className="text-2xl font-bold text-gray-900">Đăng nhập</h2>
              <p className="text-gray-600 mt-2">Chào mừng bạn quay trở lại!</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 py-3 pl-11 pr-4 outline-none transition-all focus:border-primary/40 focus:ring-2 focus:ring-primary/25"
                    placeholder="your.email@school.edu.vn"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Mật khẩu
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 py-3 pl-11 pr-11 outline-none transition-all focus:border-primary/40 focus:ring-2 focus:ring-primary/25"
                    placeholder="••••••••"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <MotionButton type="submit" variant="primary" className="w-full !py-3 text-base shadow-md">
                Đăng nhập
              </MotionButton>
            </form>

            {/* Demo Accounts */}
            <div className="mt-8 pt-6 border-t border-gray-200">
              <p className="text-sm text-gray-600 text-center mb-4">
                Tài khoản demo (nhấn để điền tự động):
              </p>
              <div className="space-y-2">
                {demoAccounts.map((account, index) => (
                  <motion.button
                    key={index}
                    type="button"
                    onClick={() => handleDemoLogin(account)}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-left transition-colors hover:bg-gray-100"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{account.email}</p>
                        <p className="text-xs text-gray-500">Mật khẩu: {account.password}</p>
                      </div>
                      <span
                        className={`rounded-full px-2 py-1 text-xs ${
                          account.role === "ADMIN"
                            ? "bg-primary/10 text-primary"
                            : account.role === "TEACHER"
                              ? "bg-sky-100 text-sky-700"
                              : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {account.role === "ADMIN" ? "Quản trị" :
                         account.role === "TEACHER" ? "Giáo viên" : "Học sinh"}
                      </span>
                    </div>
                  </motion.button>
                ))}
              </div>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-gray-600">© 2026 EduManage. Phát triển bởi Claude Code</p>
        </motion.div>
      </div>
    </div>
  );
};

export default Login;
