import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { Calendar, Plus } from "lucide-react";
import axios from "axios";
import { api } from "../../lib/api";
import { alertApiError } from "../../lib/httpError";
import Modal from "../components/Modal";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";

interface ScheduleItem {
  id: number;
  class: string;
  subject: string;
  teacher: string;
  dayOfWeek: number;
  period: number;
  room: string;
}

interface StudentTimetableItem {
  id: number;
  subject: string;
  teacher: string;
  classroom: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

const periods = [
  { number: 1, time: "07:00 - 07:45" },
  { number: 2, time: "07:50 - 08:35" },
  { number: 3, time: "08:45 - 09:30" },
  { number: 4, time: "09:35 - 10:20" },
  { number: 5, time: "10:25 - 11:10" },
  { number: 6, time: "14:00 - 14:45" },
  { number: 7, time: "14:50 - 15:35" },
  { number: 8, time: "15:45 - 16:30" },
  { number: 9, time: "16:35 - 17:20" },
];

const Schedule = () => {
  const [userRole, setUserRole] = useState<string>(() => (localStorage.getItem("userRole") || "").toUpperCase());
  const [classNames, setClassNames] = useState<string[]>([]);
  const [teacherNames, setTeacherNames] = useState<string[]>([]);
  const [subjectNames, setSubjectNames] = useState<string[]>([]);

  const [selectedClass, setSelectedClass] = useState("");
  const [viewMode, setViewMode] = useState<"class" | "teacher">("class");
  const [selectedTeacher, setSelectedTeacher] = useState("");
  const [scheduleData, setScheduleData] = useState<ScheduleItem[]>([]);
  const [studentRows, setStudentRows] = useState<StudentTimetableItem[]>([]);
  const [studentError, setStudentError] = useState("");
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    className: "",
    subjectName: "",
    teacherName: "",
    dayOfWeek: 1,
    period: 1,
    room: "",
  });

  const isStudent = userRole === "STUDENT";

  useEffect(() => {
    setUserRole((localStorage.getItem("userRole") || "").toUpperCase());
  }, []);

  const dayLabel = (day: number) => {
    if (day === 7) return "Chủ nhật";
    return `Thứ ${day + 1}`;
  };

  const loadMeta = useCallback(async () => {
    if (isStudent) return;
    try {
      const [cRes, tRes, sRes] = await Promise.all([
        api.get<string[]>("meta/class-names"),
        api.get<{ name: string }[]>("teachers"),
        api.get<{ name: string }[]>("subjects"),
      ]);
      const cn = Array.isArray(cRes.data) ? cRes.data : [];
      const tn = Array.isArray(tRes.data) ? tRes.data.map((x) => x.name).filter(Boolean) : [];
      const sn = Array.isArray(sRes.data) ? sRes.data.map((x) => x.name).filter(Boolean) : [];
      setClassNames(cn);
      setTeacherNames(tn);
      setSubjectNames(sn);
      setSelectedClass((prev) => (prev && cn.includes(prev) ? prev : cn[0] || ""));
      setSelectedTeacher((prev) => (prev && tn.includes(prev) ? prev : tn[0] || ""));
      setAddForm((f) => ({
        ...f,
        className: cn[0] || "",
        subjectName: sn[0] || "",
        teacherName: tn[0] || "",
      }));
    } catch {
      setClassNames([]);
      setTeacherNames([]);
      setSubjectNames([]);
    }
  }, [isStudent]);

  useEffect(() => {
    if (!isStudent) {
      loadMeta();
    }
  }, [loadMeta]);

  const fetchSchedule = useCallback(async () => {
    setLoading(true);
    setStudentError("");
    try {
      if (isStudent) {
        const { data } = await api.get<StudentTimetableItem[]>("timetable/student");
        const rows = Array.isArray(data) ? data : [];
        rows.sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime));
        setStudentRows(rows);
        setScheduleData([]);
        return;
      }
      if (viewMode === "class") {
        if (!selectedClass) {
          setScheduleData([]);
          return;
        }
        const { data } = await api.get<ScheduleItem[]>("schedule", {
          params: { className: selectedClass },
        });
        setScheduleData(Array.isArray(data) ? data : []);
      } else {
        if (!selectedTeacher) {
          setScheduleData([]);
          return;
        }
        const { data } = await api.get<ScheduleItem[]>("schedule", {
          params: { teacherName: selectedTeacher },
        });
        setScheduleData(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      if (isStudent && axios.isAxiosError(err)) {
        const msg = (err.response?.data as { error?: string } | undefined)?.error;
        setStudentError(msg || "Không tải được thời khóa biểu. Vui lòng đăng nhập lại.");
      }
      setScheduleData([]);
      setStudentRows([]);
    } finally {
      setLoading(false);
    }
  }, [isStudent, viewMode, selectedClass, selectedTeacher]);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  const daysOfWeek = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

  const getScheduleForSlot = (dayOfWeek: number, period: number) => {
    if (viewMode === "class") {
      return scheduleData.find(
        (item) => item.class === selectedClass && item.dayOfWeek === dayOfWeek && item.period === period
      );
    }
    return scheduleData.find(
      (item) =>
        item.teacher === selectedTeacher && item.dayOfWeek === dayOfWeek && item.period === period
    );
  };

  const subjectColors: Record<string, string> = {
    Toán: "bg-blue-100 text-blue-700 border-blue-200",
    Văn: "bg-pink-100 text-pink-700 border-pink-200",
    "Tiếng Anh": "bg-green-100 text-green-700 border-green-200",
    "Vật lý": "bg-purple-100 text-purple-700 border-purple-200",
    "Hóa học": "bg-orange-100 text-orange-700 border-orange-200",
    "Sinh học": "bg-teal-100 text-teal-700 border-teal-200",
    "Lịch sử": "bg-yellow-100 text-yellow-700 border-yellow-200",
    "Địa lý": "bg-indigo-100 text-indigo-700 border-indigo-200",
    GDCD: "bg-gray-100 text-gray-700 border-gray-200",
    "Tin học": "bg-cyan-100 text-cyan-700 border-cyan-200",
    "Thể dục": "bg-red-100 text-red-700 border-red-200",
  };

  const slotsUsed = new Set(scheduleData.map((r) => `${r.dayOfWeek}-${r.period}`)).size;
  const emptySlots = Math.max(0, periods.length * daysOfWeek.length - slotsUsed);

  const handleAddSchedule = async () => {
    try {
      await api.post("schedule", {
        className: addForm.className,
        subjectName: addForm.subjectName,
        teacherName: addForm.teacherName,
        dayOfWeek: addForm.dayOfWeek,
        period: addForm.period,
        room: addForm.room || undefined,
      });
      setAddOpen(false);
      await fetchSchedule();
      await loadMeta();
    } catch (err) {
      alertApiError(err, "Không thêm được tiết — kiểm tra trùng lịch và tên lớp/môn/GV trong hệ thống.", "Thêm tiết");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">Thời khóa biểu</h2>
          <p className="mt-1 text-gray-600">Dữ liệu từ cơ sở dữ liệu — {loading ? "Đang tải…" : "Đã đồng bộ"}</p>
        </div>
        {!isStudent ? (
          <MotionButton type="button" variant="primary" onClick={() => setAddOpen(true)}>
            <Plus className="h-5 w-5" />
            Thêm tiết học
          </MotionButton>
        ) : null}
      </div>

      {!isStudent ? (
        <Card hover={false}>
          <div className="flex flex-col flex-wrap items-start gap-6 md:flex-row md:items-center">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-gray-400" />
              <span className="text-sm text-gray-600">Xem theo:</span>
            </div>
            <div className="flex gap-2">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setViewMode("class")}
                className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
                  viewMode === "class" ? "bg-primary/10 text-primary" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                Lớp học
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setViewMode("teacher")}
                className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
                  viewMode === "teacher" ? "bg-primary/10 text-primary" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                Giáo viên
              </motion.button>
            </div>
            <div className="flex-1 min-w-[200px]" />
            {viewMode === "class" ? (
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="rounded-xl border border-gray-200 px-4 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              >
                {classNames.length === 0 ? (
                  <option value="">Chưa có lớp</option>
                ) : (
                  classNames.map((cls) => (
                    <option key={cls} value={cls}>
                      Lớp {cls}
                    </option>
                  ))
                )}
              </select>
            ) : (
              <select
                value={selectedTeacher}
                onChange={(e) => setSelectedTeacher(e.target.value)}
                className="rounded-xl border border-gray-200 px-4 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              >
                {teacherNames.length === 0 ? (
                  <option value="">Chưa có giáo viên</option>
                ) : (
                  teacherNames.map((teacher) => (
                    <option key={teacher} value={teacher}>
                      {teacher}
                    </option>
                  ))
                )}
              </select>
            )}
          </div>
        </Card>
      ) : (
        <div className="flex flex-col flex-wrap items-start gap-6 md:flex-row md:items-center">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            Bạn chỉ có quyền xem thời khóa biểu của lớp mình (read-only).
          </div>
        </div>
      )}

      {isStudent ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {studentRows.map((item) => (
            <Card key={item.id} hover={false}>
              <div className="mb-2 text-sm text-gray-500">{dayLabel(item.dayOfWeek)}</div>
              <div className="text-lg font-semibold text-gray-900">{item.subject}</div>
              <div className="mt-1 text-sm text-gray-600">Giáo viên: {item.teacher}</div>
              <div className="mt-1 text-sm text-gray-600">
                Thời gian: {item.startTime} - {item.endTime}
              </div>
              <div className="mt-1 text-sm text-gray-600">Phòng: {item.classroom || "—"}</div>
            </Card>
          ))}
          {!loading && studentRows.length === 0 ? (
            <Card hover={false}>
              <p className="text-sm text-gray-500">
                {studentError || "Chưa có thời khóa biểu cho lớp của bạn."}
              </p>
            </Card>
          ) : null}
        </div>
      ) : null}

      {!isStudent ? (
      <Card hover={false} className="!p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left">
            <thead>
              <tr className="bg-gradient-to-r from-primary to-indigo-600 text-primary-foreground">
                <th className="w-32 px-6 py-4 text-left text-sm font-semibold">Tiết</th>
                {daysOfWeek.map((day, index) => (
                  <th key={index} className="px-6 py-4 text-center text-sm font-semibold">
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {periods.map((period) => (
                <tr key={period.number} className="border-b border-gray-100 transition-colors hover:bg-gray-50/90">
                  <td className="border-r border-gray-100 bg-gray-50 px-6 py-4">
                    <div className="font-semibold text-gray-900">Tiết {period.number}</div>
                    <div className="mt-1 text-xs text-gray-500">{period.time}</div>
                  </td>
                  {daysOfWeek.map((_, dayIndex) => {
                    const scheduleItem = getScheduleForSlot(dayIndex + 1, period.number);
                    return (
                      <td key={dayIndex} className="px-3 py-3">
                        {scheduleItem ? (
                          <div
                            className={`rounded-xl border p-3 ${
                              subjectColors[scheduleItem.subject] || "border-gray-200 bg-gray-100 text-gray-700"
                            }`}
                          >
                            <div className="font-semibold text-sm mb-1">{scheduleItem.subject}</div>
                            <div className="text-xs opacity-80 truncate">
                              {viewMode === "class" ? scheduleItem.teacher : `Lớp ${scheduleItem.class}`}
                            </div>
                            <div className="text-xs opacity-70 mt-1">P.{scheduleItem.room || "—"}</div>
                          </div>
                        ) : (
                          <div className="rounded-xl border border-dashed border-gray-200 p-3 text-center text-sm text-gray-400">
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
      </Card>
      ) : null}

      {!isStudent ? (
      <div className="grid gap-6 md:grid-cols-3">
        <Card hover={false}>
          <p className="text-sm text-gray-600">Tiết đang hiển thị (theo bộ lọc)</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{slotsUsed}</p>
        </Card>
        <Card hover={false}>
          <p className="text-sm text-gray-600">Ô trống (ước lượng trên lưới 9×6)</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{Math.max(0, emptySlots)}</p>
        </Card>
        <Card hover={false}>
          <p className="text-sm text-gray-600">Môn trong hệ thống</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{subjectNames.length}</p>
        </Card>
      </div>
      ) : null}

      {!isStudent ? (
      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="Thêm tiết vào TKB" size="md">
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Lớp</label>
            <select
              value={addForm.className}
              onChange={(e) => setAddForm({ ...addForm, className: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg"
            >
              {classNames.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Môn (tên khớp trong Quản lý môn học)</label>
            <select
              value={addForm.subjectName}
              onChange={(e) => setAddForm({ ...addForm, subjectName: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg"
            >
              {subjectNames.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Giáo viên (họ tên khớp DB)</label>
            <select
              value={addForm.teacherName}
              onChange={(e) => setAddForm({ ...addForm, teacherName: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg"
            >
              {teacherNames.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Thứ (2–7)</label>
              <select
                value={addForm.dayOfWeek}
                onChange={(e) => setAddForm({ ...addForm, dayOfWeek: parseInt(e.target.value, 10) })}
                className="w-full px-3 py-2 border rounded-lg"
              >
                {[1, 2, 3, 4, 5, 6].map((d) => (
                  <option key={d} value={d}>
                    {`Thứ ${d + 1}`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tiết</label>
              <select
                value={addForm.period}
                onChange={(e) => setAddForm({ ...addForm, period: parseInt(e.target.value, 10) })}
                className="w-full px-3 py-2 border rounded-lg"
              >
                {periods.map((p) => (
                  <option key={p.number} value={p.number}>
                    Tiết {p.number}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Phòng (tuỳ chọn)</label>
            <input
              value={addForm.room}
              onChange={(e) => setAddForm({ ...addForm, room: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg"
              placeholder="101"
            />
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <MotionButton type="button" variant="secondary" onClick={() => setAddOpen(false)}>
              Hủy
            </MotionButton>
            <MotionButton type="button" variant="primary" onClick={handleAddSchedule}>
              Lưu
            </MotionButton>
          </div>
        </div>
      </Modal>
      ) : null}
    </div>
  );
};

export default Schedule;
