import { Users, GraduationCap, School, BookOpen, TrendingUp, Calendar, Award, Clock } from "lucide-react";

const Dashboard = () => {
  const stats = [
    {
      title: "Tổng học sinh",
      value: "1,234",
      change: "+12%",
      trend: "up",
      icon: Users,
      color: "bg-blue-500",
      bgLight: "bg-blue-50",
      textColor: "text-blue-600"
    },
    {
      title: "Tổng giáo viên",
      value: "89",
      change: "+5%",
      trend: "up",
      icon: GraduationCap,
      color: "bg-green-500",
      bgLight: "bg-green-50",
      textColor: "text-green-600"
    },
    {
      title: "Tổng lớp học",
      value: "45",
      change: "+2",
      trend: "up",
      icon: School,
      color: "bg-purple-500",
      bgLight: "bg-purple-50",
      textColor: "text-purple-600"
    },
    {
      title: "Môn học",
      value: "12",
      change: "Không đổi",
      trend: "neutral",
      icon: BookOpen,
      color: "bg-orange-500",
      bgLight: "bg-orange-50",
      textColor: "text-orange-600"
    },
  ];

  const recentActivities = [
    {
      type: "student",
      message: "Thêm 3 học sinh mới vào lớp 10A1",
      time: "10 phút trước",
      icon: Users,
      color: "text-blue-600",
      bgColor: "bg-blue-100"
    },
    {
      type: "grade",
      message: "Cập nhật điểm môn Toán lớp 9B",
      time: "1 giờ trước",
      icon: Award,
      color: "text-green-600",
      bgColor: "bg-green-100"
    },
    {
      type: "schedule",
      message: "Thay đổi thời khóa biểu tuần sau",
      time: "2 giờ trước",
      icon: Calendar,
      color: "text-purple-600",
      bgColor: "bg-purple-100"
    },
    {
      type: "teacher",
      message: "Giáo viên Nguyễn Văn A được phân công lớp mới",
      time: "5 giờ trước",
      icon: GraduationCap,
      color: "text-orange-600",
      bgColor: "bg-orange-100"
    },
  ];

  const upcomingClasses = [
    { subject: "Toán", class: "10A1", teacher: "Nguyễn Văn A", time: "07:30 - 08:15", room: "Phòng 101" },
    { subject: "Văn", class: "9B", teacher: "Trần Thị B", time: "08:20 - 09:05", room: "Phòng 205" },
    { subject: "Anh", class: "11C", teacher: "Lê Văn C", time: "09:15 - 10:00", room: "Phòng 303" },
    { subject: "Lý", class: "12A", teacher: "Phạm Thị D", time: "10:05 - 10:50", room: "Phòng 402" },
  ];

  const topStudents = [
    { name: "Nguyễn Văn An", class: "12A1", gpa: 9.5, avatar: "https://ui-avatars.com/api/?name=Nguyen+Van+An&background=3b82f6&color=fff" },
    { name: "Trần Thị Bình", class: "11B2", gpa: 9.3, avatar: "https://ui-avatars.com/api/?name=Tran+Thi+Binh&background=10b981&color=fff" },
    { name: "Lê Văn Cường", class: "10A3", gpa: 9.1, avatar: "https://ui-avatars.com/api/?name=Le+Van+Cuong&background=f59e0b&color=fff" },
    { name: "Phạm Thị Dung", class: "12B1", gpa: 8.9, avatar: "https://ui-avatars.com/api/?name=Pham+Thi+Dung&background=8b5cf6&color=fff" },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl p-6 text-white shadow-lg">
        <h2 className="text-2xl font-bold mb-2">Chào mừng trở lại! 👋</h2>
        <p className="text-blue-100">
          Hôm nay là {new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <div key={index} className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className={`${stat.bgLight} p-3 rounded-lg`}>
                  <Icon className={`w-6 h-6 ${stat.textColor}`} />
                </div>
                <span className={`text-sm font-medium ${stat.trend === 'up' ? 'text-green-600' : 'text-gray-500'}`}>
                  {stat.change}
                </span>
              </div>
              <h3 className="text-gray-600 text-sm mb-1">{stat.title}</h3>
              <p className="text-3xl font-bold text-gray-900">{stat.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Recent Activities */}
        <div className="lg:col-span-2 bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">Hoạt động gần đây</h3>
            <button className="text-sm text-blue-600 hover:text-blue-700 font-medium">
              Xem tất cả
            </button>
          </div>
          <div className="space-y-4">
            {recentActivities.map((activity, index) => {
              const Icon = activity.icon;
              return (
                <div key={index} className="flex items-start gap-4 p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                  <div className={`${activity.bgColor} p-2 rounded-lg`}>
                    <Icon className={`w-5 h-5 ${activity.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-900 font-medium">{activity.message}</p>
                    <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {activity.time}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Students */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">Học sinh xuất sắc</h3>
            <TrendingUp className="w-5 h-5 text-green-600" />
          </div>
          <div className="space-y-4">
            {topStudents.map((student, index) => (
              <div key={index} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                <div className="relative">
                  <img src={student.avatar} alt={student.name} className="w-10 h-10 rounded-full" />
                  {index < 3 && (
                    <div className={`absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold text-white ${
                      index === 0 ? 'bg-yellow-500' : index === 1 ? 'bg-gray-400' : 'bg-orange-600'
                    }`}>
                      {index + 1}
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{student.name}</p>
                  <p className="text-xs text-gray-500">{student.class}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-blue-600">{student.gpa}</p>
                  <p className="text-xs text-gray-500">GPA</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Upcoming Classes */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-gray-900">Lịch học hôm nay</h3>
          <Calendar className="w-5 h-5 text-blue-600" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Môn học</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Lớp</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Giáo viên</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Thời gian</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Phòng</th>
              </tr>
            </thead>
            <tbody>
              {upcomingClasses.map((item, index) => (
                <tr key={index} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4">
                    <span className="inline-block px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-medium">
                      {item.subject}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-900">{item.class}</td>
                  <td className="py-3 px-4 text-sm text-gray-600">{item.teacher}</td>
                  <td className="py-3 px-4 text-sm text-gray-600">{item.time}</td>
                  <td className="py-3 px-4 text-sm text-gray-600">{item.room}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
