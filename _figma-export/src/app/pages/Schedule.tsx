import { useState } from "react";
import { Calendar, Plus, Filter, ChevronLeft, ChevronRight } from "lucide-react";

interface ScheduleItem {
  id: number;
  class: string;
  subject: string;
  teacher: string;
  dayOfWeek: number;
  period: number;
  room: string;
}

const Schedule = () => {
  const [selectedClass, setSelectedClass] = useState("10A1");
  const [viewMode, setViewMode] = useState<"class" | "teacher">("class");
  const [selectedTeacher, setSelectedTeacher] = useState("Nguyễn Văn An");

  const classes = ["10A1", "10A2", "10B1", "11A1", "11B2", "12A3"];
  const teachers = ["Nguyễn Văn An", "Trần Thị Bình", "Lê Văn Cường", "Phạm Thị Dung"];

  const scheduleData: ScheduleItem[] = [
    // Thứ 2
    { id: 1, class: "10A1", subject: "Toán", teacher: "Nguyễn Văn An", dayOfWeek: 1, period: 1, room: "101" },
    { id: 2, class: "10A1", subject: "Văn", teacher: "Trần Thị Bình", dayOfWeek: 1, period: 2, room: "102" },
    { id: 3, class: "10A1", subject: "Anh", teacher: "Lê Văn Cường", dayOfWeek: 1, period: 3, room: "103" },
    { id: 4, class: "10A1", subject: "Lý", teacher: "Phạm Thị Dung", dayOfWeek: 1, period: 4, room: "104" },
    // Thứ 3
    { id: 5, class: "10A1", subject: "Hóa", teacher: "Nguyễn Văn An", dayOfWeek: 2, period: 1, room: "105" },
    { id: 6, class: "10A1", subject: "Sinh", teacher: "Trần Thị Bình", dayOfWeek: 2, period: 2, room: "106" },
    { id: 7, class: "10A1", subject: "Sử", teacher: "Lê Văn Cường", dayOfWeek: 2, period: 3, room: "107" },
    { id: 8, class: "10A1", subject: "Địa", teacher: "Phạm Thị Dung", dayOfWeek: 2, period: 4, room: "108" },
    // Thứ 4
    { id: 9, class: "10A1", subject: "Toán", teacher: "Nguyễn Văn An", dayOfWeek: 3, period: 1, room: "101" },
    { id: 10, class: "10A1", subject: "Anh", teacher: "Lê Văn Cường", dayOfWeek: 3, period: 2, room: "103" },
    { id: 11, class: "10A1", subject: "Văn", teacher: "Trần Thị Bình", dayOfWeek: 3, period: 3, room: "102" },
    { id: 12, class: "10A1", subject: "Thể dục", teacher: "Phạm Thị Dung", dayOfWeek: 3, period: 4, room: "Sân" },
    // Thứ 5
    { id: 13, class: "10A1", subject: "Lý", teacher: "Phạm Thị Dung", dayOfWeek: 4, period: 1, room: "104" },
    { id: 14, class: "10A1", subject: "Hóa", teacher: "Nguyễn Văn An", dayOfWeek: 4, period: 2, room: "105" },
    { id: 15, class: "10A1", subject: "Toán", teacher: "Nguyễn Văn An", dayOfWeek: 4, period: 3, room: "101" },
    { id: 16, class: "10A1", subject: "Tin", teacher: "Lê Văn Cường", dayOfWeek: 4, period: 4, room: "Máy" },
    // Thứ 6
    { id: 17, class: "10A1", subject: "Anh", teacher: "Lê Văn Cường", dayOfWeek: 5, period: 1, room: "103" },
    { id: 18, class: "10A1", subject: "Văn", teacher: "Trần Thị Bình", dayOfWeek: 5, period: 2, room: "102" },
    { id: 19, class: "10A1", subject: "GDCD", teacher: "Phạm Thị Dung", dayOfWeek: 5, period: 3, room: "109" },
    { id: 20, class: "10A1", subject: "Sinh hoạt", teacher: "Trần Thị Bình", dayOfWeek: 5, period: 5, room: "102" },
  ];

  const daysOfWeek = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
  const periods = [
    { number: 1, time: "07:30 - 08:15" },
    { number: 2, time: "08:20 - 09:05" },
    { number: 3, time: "09:15 - 10:00" },
    { number: 4, time: "10:05 - 10:50" },
    { number: 5, time: "14:00 - 14:45" },
  ];

  const getScheduleForSlot = (dayOfWeek: number, period: number) => {
    return scheduleData.find(
      item => item.class === selectedClass && item.dayOfWeek === dayOfWeek && item.period === period
    );
  };

  const subjectColors: Record<string, string> = {
    "Toán": "bg-blue-100 text-blue-700 border-blue-200",
    "Văn": "bg-pink-100 text-pink-700 border-pink-200",
    "Anh": "bg-green-100 text-green-700 border-green-200",
    "Lý": "bg-purple-100 text-purple-700 border-purple-200",
    "Hóa": "bg-orange-100 text-orange-700 border-orange-200",
    "Sinh": "bg-teal-100 text-teal-700 border-teal-200",
    "Sử": "bg-yellow-100 text-yellow-700 border-yellow-200",
    "Địa": "bg-indigo-100 text-indigo-700 border-indigo-200",
    "GDCD": "bg-gray-100 text-gray-700 border-gray-200",
    "Tin": "bg-cyan-100 text-cyan-700 border-cyan-200",
    "Thể dục": "bg-red-100 text-red-700 border-red-200",
    "Sinh hoạt": "bg-emerald-100 text-emerald-700 border-emerald-200",
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Thời khóa biểu</h2>
          <p className="text-gray-600 mt-1">Tuần 15 (11/04/2026 - 17/04/2026)</p>
        </div>
        <button className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm">
          <Plus className="w-5 h-5" />
          Thêm tiết học
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-gray-400" />
            <span className="text-sm text-gray-600">Xem theo:</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setViewMode("class")}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                viewMode === "class"
                  ? "bg-blue-100 text-blue-700"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              Lớp học
            </button>
            <button
              onClick={() => setViewMode("teacher")}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                viewMode === "teacher"
                  ? "bg-blue-100 text-blue-700"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              Giáo viên
            </button>
          </div>
          <div className="flex-1"></div>
          {viewMode === "class" ? (
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            >
              {classes.map(cls => (
                <option key={cls} value={cls}>Lớp {cls}</option>
              ))}
            </select>
          ) : (
            <select
              value={selectedTeacher}
              onChange={(e) => setSelectedTeacher(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            >
              {teachers.map(teacher => (
                <option key={teacher} value={teacher}>{teacher}</option>
              ))}
            </select>
          )}
          <div className="flex gap-2">
            <button className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </button>
            <button className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
              <ChevronRight className="w-5 h-5 text-gray-600" />
            </button>
          </div>
        </div>
      </div>

      {/* Schedule Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead>
              <tr className="bg-gradient-to-r from-blue-500 to-blue-600 text-white">
                <th className="py-4 px-4 text-left font-semibold w-32">Tiết</th>
                {daysOfWeek.map((day, index) => (
                  <th key={index} className="py-4 px-4 text-center font-semibold">
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {periods.map((period) => (
                <tr key={period.number} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-4 px-4 bg-gray-50 border-r border-gray-100">
                    <div className="font-semibold text-gray-900">Tiết {period.number}</div>
                    <div className="text-xs text-gray-500 mt-1">{period.time}</div>
                  </td>
                  {daysOfWeek.map((_, dayIndex) => {
                    const scheduleItem = getScheduleForSlot(dayIndex + 1, period.number);
                    return (
                      <td key={dayIndex} className="py-2 px-2">
                        {scheduleItem ? (
                          <div
                            className={`p-3 rounded-lg border ${
                              subjectColors[scheduleItem.subject] || "bg-gray-100 text-gray-700 border-gray-200"
                            } cursor-pointer hover:shadow-md transition-all`}
                          >
                            <div className="font-semibold text-sm mb-1">{scheduleItem.subject}</div>
                            <div className="text-xs opacity-80 truncate">{scheduleItem.teacher}</div>
                            <div className="text-xs opacity-70 mt-1">P.{scheduleItem.room}</div>
                          </div>
                        ) : (
                          <div className="p-3 rounded-lg border border-dashed border-gray-200 text-center text-gray-400 text-sm hover:border-blue-300 hover:bg-blue-50 cursor-pointer transition-colors">
                            Trống
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Legend */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
        <h3 className="text-sm font-semibold text-gray-900 mb-4">Chú thích môn học:</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {Object.entries(subjectColors).map(([subject, color]) => (
            <div key={subject} className="flex items-center gap-2">
              <div className={`w-4 h-4 rounded ${color} border`}></div>
              <span className="text-sm text-gray-700">{subject}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <Calendar className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Tổng tiết/tuần</p>
              <p className="text-2xl font-bold text-gray-900">25</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <Filter className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Tiết trống</p>
              <p className="text-2xl font-bold text-gray-900">5</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <Plus className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Môn học</p>
              <p className="text-2xl font-bold text-gray-900">12</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Schedule;
