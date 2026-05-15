import { useState, useEffect, type FormEvent } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router";
import { School, Mail, Lock, Eye, EyeOff, IdCard } from "lucide-react";
import { MotionButton } from "../components/MotionButton";
import axios from "axios";
import { api, readApiErrorMessage } from "../../lib/api";
import { saveSessionFromToken } from "../../lib/session";

type LoginMode = "staff" | "student";

const Login = () => {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<LoginMode>("staff");
  const [formData, setFormData] = useState({
    email: "",
    studentCode: "",
    password: "",
  });
  const [error, setError] = useState("");

  useEffect(() => {
    if (localStorage.getItem("isLoggedIn")) navigate("/", { replace: true });
  }, [navigate]);

  /** Demo: học sinh đầu seed — email student@school.edu.vn, mật khẩu student123 */
  const demoStudent = {
    email: "student@school.edu.vn",
    password: "student123",
    role: "STUDENT",
    name: "Nguyễn Minh Tuấn",
  };
  const demoStaff = [
    { email: "admin@school.edu.vn", password: "admin123", role: "ADMIN", name: "Quản trị viên" },
    { email: "teacher@school.edu.vn", password: "teacher123", role: "TEACHER", name: "Nguyễn Văn An" },
    { email: "parent@school.edu.vn", password: "parent123", role: "PARENT", name: "Phụ huynh (demo)" },
    { email: "bgh@school.edu.vn", password: "office123", role: "BGH", name: "Ban giám hiệu (demo)" },
    { email: "accountant@school.edu.vn", password: "office123", role: "ACCOUNTANT", name: "Kế toán (demo)" },
    { email: "staff@school.edu.vn", password: "office123", role: "STAFF", name: "Văn phòng (demo)" },
  ];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    const staffId = formData.email.trim();
    const staffLogin =
      staffId.includes("@") ? staffId.toLowerCase() : staffId;

    const payload =
      mode === "student"
        ? {
            studentCode: formData.studentCode.trim(),
            password: formData.password,
          }
        : {
            identifier: staffLogin,
            email: staffLogin,
            password: formData.password,
          };

    try {
      const { data } = await api.post<{
        ok?: boolean;
        userId?: number;
        role: string;
        name: string;
        email?: string;
        token?: string;
        accessToken?: string;
        refreshToken?: string;
        studentCode?: string | null;
      }>("auth/login", payload);
      const accessCandidate = data?.accessToken || data?.token;
      const loginOk =
        Boolean(data?.ok) ||
        Boolean(accessCandidate && data?.role);
      if (loginOk && data && data.role) {
        localStorage.setItem("isLoggedIn", "true");
        localStorage.setItem("userRole", data.role);
        localStorage.setItem("userName", data.name);
        localStorage.setItem(
          "userEmail",
          data.email || (mode === "staff" ? staffId : formData.studentCode.trim()),
        );
        const access = accessCandidate;
        if (access) {
          localStorage.setItem("accessToken", access);
          saveSessionFromToken(access);
        } else {
          localStorage.removeItem("accessToken");
          saveSessionFromToken(undefined);
        }
        if (data.refreshToken) {
          localStorage.setItem("refreshToken", data.refreshToken);
        } else {
          localStorage.removeItem("refreshToken");
        }
        if (data.userId != null) {
          localStorage.setItem("userId", String(data.userId));
        } else {
          localStorage.removeItem("userId");
        }
        if (data.studentCode) {
          localStorage.setItem("studentCode", data.studentCode);
        } else {
          localStorage.removeItem("studentCode");
        }
        navigate(data.role === "PARENT" ? "/parent" : "/");
        return;
      }
    } catch (err) {
      const apiMsg = readApiErrorMessage(err);
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        setError(apiMsg || "Thông tin đăng nhập không đúng");
        return;
      }
      if (axios.isAxiosError(err) && err.response?.status === 403) {
        setError(apiMsg || "Không được phép đăng nhập theo cách này");
        return;
      }
      if (axios.isAxiosError(err) && (err.code === "ERR_NETWORK" || err.message === "Network Error")) {
        /* fallback demo */
      } else if (axios.isAxiosError(err)) {
        setError(apiMsg || "Đăng nhập thất bại — kiểm tra backend đang chạy (port 3000) và đã migrate/seed.");
        return;
      }
    }

    if (mode === "staff") {
      const account = demoStaff.find(
        (a) => a.email === formData.email.trim() && a.password === formData.password
      );
      if (account) {
        localStorage.setItem("isLoggedIn", "true");
        localStorage.setItem("userRole", account.role);
        localStorage.setItem("userName", account.name);
        localStorage.setItem("userEmail", account.email);
        localStorage.removeItem("accessToken");
        saveSessionFromToken(undefined);
        localStorage.removeItem("userId");
        localStorage.removeItem("studentCode");
        navigate(account.role === "PARENT" ? "/parent" : "/");
        return;
      }
    } else {
      const id = formData.studentCode.trim().toLowerCase();
      if (id === demoStudent.email.toLowerCase() && formData.password === demoStudent.password) {
        localStorage.setItem("isLoggedIn", "true");
        localStorage.setItem("userRole", demoStudent.role);
        localStorage.setItem("userName", demoStudent.name);
        localStorage.setItem("userEmail", demoStudent.email);
        localStorage.removeItem("accessToken");
        saveSessionFromToken(undefined);
        localStorage.removeItem("userId");
        localStorage.removeItem("studentCode");
        navigate("/");
        return;
      }
    }

    setError(
      "Đăng nhập thất bại. Học sinh: email trường hoặc mã trên QR điểm danh + mật khẩu. Hoặc thử nút demo khi backend tắt.",
    );
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#F9FAFB] via-white to-indigo-50 p-6">
      <div className="grid w-full max-w-6xl items-center gap-6 lg:grid-cols-2">
        <div className="hidden lg:block">
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-indigo-700 shadow-lg">
                <School className="h-9 w-9 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">EduManage</h1>
                <p className="text-gray-600">Đăng nhập an toàn — QR chỉ dùng điểm danh / nhận diện, không dùng đăng nhập</p>
              </div>
            </div>
          </div>
        </div>

        <motion.div
          className="mx-auto w-full max-w-md"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, duration: 0.25 }}
        >
          <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-md">
            <div className="mb-6 text-center">
              <h2 className="text-2xl font-bold text-gray-900">Đăng nhập</h2>
              <p className="mt-2 text-gray-600">Chọn loại tài khoản</p>
            </div>

            <div className="mb-6 flex rounded-xl border border-gray-200 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("staff");
                  setError("");
                }}
                className={`flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
                  mode === "staff" ? "bg-primary text-white shadow-sm" : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                Quản trị / Giáo viên
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("student");
                  setError("");
                }}
                className={`flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
                  mode === "student" ? "bg-primary text-white shadow-sm" : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                Học sinh
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {error ? (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              ) : null}

              {mode === "staff" ? (
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">Email hoặc mã giáo viên</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      autoComplete="username"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full rounded-xl border border-gray-200 py-3 pl-11 pr-4 outline-none transition-all focus:border-primary/40 focus:ring-2 focus:ring-primary/25"
                      placeholder="Email (admin / GV / phụ huynh) hoặc mã GV"
                      required
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">Email trường hoặc mã điểm danh</label>
                  <div className="relative">
                    <IdCard className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      autoComplete="username"
                      value={formData.studentCode}
                      onChange={(e) => {
                        const v = e.target.value;
                        setFormData({
                          ...formData,
                          studentCode: v.includes("@") ? v : v.toUpperCase(),
                        });
                      }}
                      className="w-full rounded-xl border border-gray-200 py-3 pl-11 pr-4 outline-none transition-all focus:border-primary/40 focus:ring-2 focus:ring-primary/25"
                      placeholder="VD: ten@student.edu.vn"
                      required
                    />
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    Có thể dùng email trường hoặc mã in trên QR điểm danh. QR không thay thế mật khẩu.
                  </p>
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">Mật khẩu</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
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
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <MotionButton type="submit" variant="primary" className="w-full !py-3 text-base shadow-md">
                Đăng nhập
              </MotionButton>
            </form>

            <div className="mt-8 border-t border-gray-200 pt-6">
              <p className="mb-2 text-center text-sm text-gray-600">Demo nhanh (điền form)</p>
              <p className="mb-4 text-center text-xs text-gray-500">
                Mật khẩu demo chỉ khớp sau khi đã chạy seed DB:{" "}
                <code className="rounded bg-gray-100 px-1 py-0.5 text-[11px]">npm run db:seed</code>{" "}
                (thư mục gốc project). Không seed thì API báo sai tài khoản/mật khẩu.
              </p>
              <div className="space-y-2">
                {demoStaff.map((account, index) => (
                  <motion.button
                    key={index}
                    type="button"
                    onClick={() => {
                      setMode("staff");
                      setFormData({ email: account.email, studentCode: "", password: account.password });
                    }}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-left transition-colors hover:bg-gray-100"
                  >
                    <p className="text-sm font-medium text-gray-900">{account.email}</p>
                    <p className="text-xs text-gray-500">{account.role}</p>
                  </motion.button>
                ))}
                <motion.button
                  type="button"
                  onClick={() => {
                    setMode("student");
                    setFormData({
                      email: "",
                      studentCode: demoStudent.email,
                      password: demoStudent.password,
                    });
                  }}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  className="w-full rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-left transition-colors hover:bg-emerald-100"
                >
                  <p className="text-sm font-medium text-emerald-900">Học sinh: {demoStudent.email}</p>
                  <p className="text-xs text-emerald-700">Mật khẩu: {demoStudent.password} (sau khi chạy seed)</p>
                </motion.button>
              </div>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-gray-600">© 2026 EduManage</p>
        </motion.div>
      </div>
    </div>
  );
};

export default Login;
