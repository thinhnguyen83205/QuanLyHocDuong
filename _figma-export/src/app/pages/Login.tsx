import { useState } from "react";
import { useNavigate } from "react-router";
import { School, Mail, Lock, Eye, EyeOff } from "lucide-react";

const Login = () => {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    role: "ADMIN"
  });
  const [error, setError] = useState("");

  // Demo accounts
  const demoAccounts = [
    { email: "admin@school.edu.vn", password: "admin123", role: "ADMIN", name: "Nguyễn Văn A" },
    { email: "teacher@school.edu.vn", password: "teacher123", role: "TEACHER", name: "Trần Thị B" },
    { email: "student@school.edu.vn", password: "student123", role: "STUDENT", name: "Lê Văn C" },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const account = demoAccounts.find(
      acc => acc.email === formData.email && acc.password === formData.password
    );

    if (account) {
      localStorage.setItem("isLoggedIn", "true");
      localStorage.setItem("userRole", account.role);
      localStorage.setItem("userName", account.name);
      navigate("/");
    } else {
      setError("Email hoặc mật khẩu không chính xác");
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
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 flex items-center justify-center p-4">
      <div className="w-full max-w-6xl grid lg:grid-cols-2 gap-8 items-center">
        {/* Left Side - Branding */}
        <div className="hidden lg:block">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center shadow-lg">
                <School className="w-9 h-9 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">EduManage</h1>
                <p className="text-gray-600">Hệ thống quản lý trường học</p>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-8 shadow-lg border border-gray-100">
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
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-gradient-to-r from-blue-500 to-indigo-500 rounded-2xl p-8 text-white shadow-lg">
              <p className="text-lg font-medium mb-2">
                "Giải pháp quản lý số hóa toàn diện cho các trường Tiểu học, THCS và THPT"
              </p>
              <p className="text-blue-100 text-sm">
                Được tin dùng bởi hơn 500+ trường học trên toàn quốc
              </p>
            </div>
          </div>
        </div>

        {/* Right Side - Login Form */}
        <div className="w-full max-w-md mx-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8">
            <div className="text-center mb-8">
              <div className="lg:hidden mb-4">
                <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center shadow-lg mx-auto">
                  <School className="w-9 h-9 text-white" />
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
                    className="w-full pl-11 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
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
                    className="w-full pl-11 pr-11 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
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

              <button
                type="submit"
                className="w-full bg-gradient-to-r from-blue-500 to-blue-600 text-white py-3 rounded-lg font-medium hover:from-blue-600 hover:to-blue-700 transition-all shadow-lg hover:shadow-xl"
              >
                Đăng nhập
              </button>
            </form>

            {/* Demo Accounts */}
            <div className="mt-8 pt-6 border-t border-gray-200">
              <p className="text-sm text-gray-600 text-center mb-4">
                Tài khoản demo (nhấn để điền tự động):
              </p>
              <div className="space-y-2">
                {demoAccounts.map((account, index) => (
                  <button
                    key={index}
                    onClick={() => handleDemoLogin(account)}
                    className="w-full text-left px-4 py-2.5 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors border border-gray-200"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{account.email}</p>
                        <p className="text-xs text-gray-500">Mật khẩu: {account.password}</p>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        account.role === "ADMIN" ? "bg-purple-100 text-purple-700" :
                        account.role === "TEACHER" ? "bg-blue-100 text-blue-700" :
                        "bg-green-100 text-green-700"
                      }`}>
                        {account.role === "ADMIN" ? "Quản trị" :
                         account.role === "TEACHER" ? "Giáo viên" : "Học sinh"}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="text-center text-sm text-gray-600 mt-6">
            © 2026 EduManage. Phát triển bởi Claude Code
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
