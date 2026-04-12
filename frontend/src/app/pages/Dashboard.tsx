import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Users, GraduationCap, School, BookOpen, Calendar, Award, Clock } from "lucide-react";
import { Card } from "../components/Card";
import { api } from "../../lib/api";

interface ScheduleRow {
  id: number;
  class: string;
  subject: string;
  teacher: string;
  dayOfWeek: number;
  period: number;
  room: string;
}

interface GradeRow {
  studentId: number;
  studentName: string;
  className: string;
  subject: string;
  average: number | null;
}

const PERIOD_LABELS: Record<number, string> = {
  1: "07:30 - 08:15",
  2: "08:20 - 09:05",
  3: "09:15 - 10:00",
  4: "10:05 - 10:50",
  5: "14:00 - 14:45",
};

function jsDateToSchoolDay(d: Date): number {
  const j = d.getDay();
  return j === 0 ? 7 : j;
}

const statContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.06 },
  },
};

const statItem = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } },
};

const Dashboard = () => {
  const [welcomeName, setWelcomeName] = useState("bạn");
  const [counts, setCounts] = useState({
    students: 0,
    teachers: 0,
    classes: 0,
    subjects: 0,
  });
  const [todayRows, setTodayRows] = useState<ScheduleRow[]>([]);
  const [topStudents, setTopStudents] = useState<
    { name: string; className: string; gpa: number; avatar: string }[]
  >([]);
  const [recentStudents, setRecentStudents] = useState<{ name: string; className: string }[]>([]);

  useEffect(() => {
    setWelcomeName(localStorage.getItem("userName") || "bạn");
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get<{
          students: number;
          teachers: number;
          classes: number;
          subjects: number;
        }>("dashboard/stats");
        if (data && typeof data.students === "number") {
          setCounts({
            students: data.students,
            teachers: data.teachers,
            classes: data.classes,
            subjects: data.subjects,
          });
        }
      } catch {
        /* keep 0 */
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      const day = jsDateToSchoolDay(new Date());
      try {
        const { data } = await api.get<ScheduleRow[]>("schedule");
        if (!Array.isArray(data)) return;
        const rows = data.filter((r) => r.dayOfWeek === day).sort((a, b) => a.period - b.period);
        setTodayRows(rows);
      } catch {
        setTodayRows([]);
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get<GradeRow[]>("grades");
        if (!Array.isArray(data) || !data.length) {
          setTopStudents([]);
          return;
        }
        const byStudent = new Map<number, { name: string; className: string; sum: number; n: number }>();
        for (const g of data) {
          if (g.average == null) continue;
          const cur = byStudent.get(g.studentId) || {
            name: g.studentName,
            className: g.className,
            sum: 0,
            n: 0,
          };
          cur.sum += g.average;
          cur.n += 1;
          cur.name = g.studentName;
          cur.className = g.className;
          byStudent.set(g.studentId, cur);
        }
        const ranked = Array.from(byStudent.values())
          .map((x) => ({
            name: x.name,
            className: x.className,
            gpa: Math.round((x.sum / x.n) * 10) / 10,
            avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(x.name)}&background=4F46E5&color=fff`,
          }))
          .sort((a, b) => b.gpa - a.gpa)
          .slice(0, 4);
        setTopStudents(ranked);
      } catch {
        setTopStudents([]);
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get<{ name: string; className: string }[]>("students");
        if (!Array.isArray(data)) return;
        const tail = data.slice(-4).reverse();
        setRecentStudents(tail.map((s) => ({ name: s.name, className: s.className || "—" })));
      } catch {
        setRecentStudents([]);
      }
    })();
  }, []);

  const stats = [
    {
      title: "Tổng học sinh",
      value: counts.students.toLocaleString("vi-VN"),
      icon: Users,
      accent: "bg-primary/10 text-primary",
    },
    {
      title: "Tổng giáo viên",
      value: counts.teachers.toLocaleString("vi-VN"),
      icon: GraduationCap,
      accent: "bg-emerald-100 text-emerald-700",
    },
    {
      title: "Tổng lớp học",
      value: counts.classes.toLocaleString("vi-VN"),
      icon: School,
      accent: "bg-violet-100 text-violet-700",
    },
    {
      title: "Môn học",
      value: counts.subjects.toLocaleString("vi-VN"),
      icon: BookOpen,
      accent: "bg-amber-100 text-amber-800",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.25, 0.1, 0.25, 1] }}
        className="rounded-xl bg-gradient-to-br from-primary to-indigo-700 p-6 text-primary-foreground shadow-lg"
      >
        <h2 className="text-2xl font-bold tracking-tight">Xin chào, {welcomeName}</h2>
        <p className="mt-2 text-indigo-100">
          Hôm nay là{" "}
          {new Date().toLocaleDateString("vi-VN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
      </motion.div>

      <motion.div
        className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4"
        variants={statContainer}
        initial="hidden"
        animate="show"
      >
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <motion.div key={index} variants={statItem}>
              <Card>
                <div className="mb-4 flex items-center justify-between">
                  <div className={`rounded-xl p-3 ${stat.accent}`}>
                    <Icon className="h-6 w-6" />
                  </div>
                </div>
                <h3 className="mb-1 text-sm text-gray-600">{stat.title}</h3>
                <p className="text-3xl font-bold tracking-tight text-gray-900">{stat.value}</p>
              </Card>
            </motion.div>
          );
        })}
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" hover={false}>
          <h3 className="mb-6 text-lg font-semibold text-gray-900">Hoạt động gần đây (học sinh mới thêm)</h3>
          <div className="flex flex-col gap-4">
            {recentStudents.length === 0 ? (
              <p className="text-sm text-gray-500">Chưa có dữ liệu — thêm học sinh trong module Học sinh.</p>
            ) : (
              recentStudents.map((s, index) => (
                <motion.div
                  key={index}
                  whileHover={{ x: 4 }}
                  className="flex items-start gap-4 rounded-xl bg-gray-50 p-4"
                >
                  <div className="rounded-xl bg-primary/10 p-2">
                    <Users className="h-5 w-5 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900">{s.name}</p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                      <Clock className="h-3 w-3" />
                      Lớp {s.className}
                    </p>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </Card>

        <Card hover={false}>
          <div className="mb-6 flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900">Điểm TB cao (theo CSDL)</h3>
            <Award className="h-5 w-5 text-emerald-600" />
          </div>
          <div className="flex flex-col gap-4">
            {topStudents.length === 0 ? (
              <p className="text-sm text-gray-500">Chưa có điểm — nhập ở module Điểm số.</p>
            ) : (
              topStudents.map((student, index) => (
                <motion.div
                  key={index}
                  whileHover={{ scale: 1.01 }}
                  className="flex items-center gap-3 rounded-xl bg-gray-50 p-3"
                >
                  <img src={student.avatar} alt="" className="h-10 w-10 rounded-full ring-2 ring-white" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-900">{student.name}</p>
                    <p className="text-xs text-gray-500">{student.className}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-primary">{student.gpa}</p>
                    <p className="text-xs text-gray-500">TB</p>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </Card>
      </div>

      <Card hover={false} className="!p-0 overflow-hidden">
        <div className="flex items-center justify-between border-b border-gray-100 p-6">
          <h3 className="text-lg font-semibold text-gray-900">Lịch học hôm nay (theo TKB trong hệ thống)</h3>
          <Calendar className="h-5 w-5 text-primary" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr>
                <th className="px-6 py-4 text-sm font-semibold text-gray-700">Tiết</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-700">Môn học</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-700">Lớp</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-700">Giáo viên</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-700">Phòng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {todayRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-sm text-gray-500">
                    Không có tiết nào trong TKB cho hôm nay — cập nhật tại module Thời khóa biểu.
                  </td>
                </tr>
              ) : (
                todayRows.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-gray-50/90">
                    <td className="px-6 py-4 text-sm text-gray-700">
                      Tiết {item.period}
                      <div className="text-xs text-gray-400">{PERIOD_LABELS[item.period] || ""}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-block rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
                        {item.subject}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">{item.class}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{item.teacher}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{item.room || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export default Dashboard;
