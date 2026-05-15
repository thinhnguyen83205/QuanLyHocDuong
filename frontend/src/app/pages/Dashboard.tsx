import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router";
import { Users, GraduationCap, School, BookOpen, Calendar, Award, Clock, ChevronRight, Megaphone, History, Trash2, Globe2 } from "lucide-react";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";
import { api } from "../../lib/api";
import { unwrapData } from "../../lib/apiEnvelope";
import { alertApiError } from "../../lib/httpError";
import type { Class } from "@/types";

interface ScheduleRow {
  id: number;
  class: string;
  subject: string;
  teacher: string;
  dayOfWeek: number;
  period: number;
  room: string;
}

interface RecentStudentRow {
  id: number;
  name: string;
  studentCode: string;
  className: string;
}

interface DashboardNotificationRow {
  scope?: "class" | "school";
  id: number;
  classId?: number;
  className: string;
  title: string;
  message: string;
  senderUserId: number;
  senderName: string;
  createdAt: string;
  read: boolean;
}

interface WeeklySpotlight {
  id: number;
  studentId: number;
  studentName: string;
  className: string;
  scoreSummary: string;
  achievementSummary: string;
  yearWeek: string;
  updatedAt: string;
}

const PERIOD_LABELS: Record<number, string> = {
  1: "07:30 - 08:15",
  2: "08:20 - 09:05",
  3: "09:15 - 10:00",
  4: "10:05 - 10:50",
  5: "14:00 - 14:45",
};

/** Số bản ghi lịch sử thông báo trên Tổng quan (tối đa theo API 50). */
const DASH_NOTIF_HISTORY_LIMIT = 25;

function jsDateToSchoolDay(d: Date): number {
  const j = d.getDay();
  return j === 0 ? 7 : j;
}

/** Nhãn thời gian tương đối cho lịch sử thông báo (tooltip dùng chuỗi đầy đủ). */
function formatNotificationRelative(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const now = Date.now();
  const diffMs = now - d.getTime();
  const diffM = Math.floor(diffMs / 60000);
  if (diffM < 1) return "Vừa xong";
  if (diffM < 60) return `${diffM} phút trước`;

  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  const startTomorrow = new Date(startToday);
  startTomorrow.setDate(startTomorrow.getDate() + 1);
  if (d >= startToday && d < startTomorrow) {
    return `Hôm nay ${d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`;
  }
  const startYesterday = new Date(startToday);
  startYesterday.setDate(startYesterday.getDate() - 1);
  if (d >= startYesterday && d < startToday) return "Hôm qua";

  const diffDays = Math.floor(diffMs / 86400000);
  if (diffDays < 7) return `${diffDays} ngày trước`;
  return d.toLocaleDateString("vi-VN", { day: "numeric", month: "short", year: "numeric" });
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

/** Khớp quyền menu trong Layout — chỉ bọc Link khi role được phép. */
function canOpenModule(role: string, path: "/students" | "/teachers" | "/classes" | "/subjects"): boolean {
  const r = role || "";
  switch (path) {
    case "/students":
      return ["ADMIN", "BGH", "TEACHER", "STAFF", "ACCOUNTANT"].includes(r);
    case "/teachers":
      return ["ADMIN", "BGH"].includes(r);
    case "/classes":
      return ["ADMIN", "BGH", "TEACHER", "STAFF", "ACCOUNTANT"].includes(r);
    case "/subjects":
      return ["ADMIN", "BGH"].includes(r);
    default:
      return false;
  }
}

const Dashboard = () => {
  const [welcomeName, setWelcomeName] = useState("bạn");
  const [userRole, setUserRole] = useState("");
  const [counts, setCounts] = useState({
    students: 0,
    teachers: 0,
    classes: 0,
    subjects: 0,
  });
  const [todayRows, setTodayRows] = useState<ScheduleRow[]>([]);
  const [weeklySpotlights, setWeeklySpotlights] = useState<WeeklySpotlight[]>([]);
  const [weeklyLabel, setWeeklyLabel] = useState("");
  const [recentStudents, setRecentStudents] = useState<RecentStudentRow[]>([]);
  const [dashNotifications, setDashNotifications] = useState<DashboardNotificationRow[]>([]);
  const [schoolDashNotifications, setSchoolDashNotifications] = useState<DashboardNotificationRow[]>([]);
  const [classOptions, setClassOptions] = useState<{ id: number; name: string }[]>([]);
  const [composeClassId, setComposeClassId] = useState("");
  const [composeTitle, setComposeTitle] = useState("");
  const [composeMessage, setComposeMessage] = useState("");
  const [composeSending, setComposeSending] = useState(false);
  const [schoolComposeTitle, setSchoolComposeTitle] = useState("");
  const [schoolComposeMessage, setSchoolComposeMessage] = useState("");
  const [schoolComposeSending, setSchoolComposeSending] = useState(false);
  const [deletingNotifId, setDeletingNotifId] = useState<number | null>(null);
  const [deletingSchoolNotifId, setDeletingSchoolNotifId] = useState<number | null>(null);
  const [dashboardNotifTab, setDashboardNotifTab] = useState<"class" | "school">("class");

  useEffect(() => {
    setWelcomeName(localStorage.getItem("userName") || "bạn");
    setUserRole(localStorage.getItem("userRole") || "");
  }, []);

  const canViewRecentStudents = useMemo(() => canOpenModule(userRole, "/students"), [userRole]);
  const canComposeClassNotification = useMemo(
    () => userRole === "ADMIN" || userRole === "BGH" || userRole === "TEACHER",
    [userRole],
  );

  const canComposeSchoolWide = useMemo(
    () => userRole === "ADMIN" || userRole === "BGH",
    [userRole],
  );

  const canOpenSchedule = useMemo(
    () => ["ADMIN", "BGH", "TEACHER", "STUDENT", "STAFF", "ACCOUNTANT"].includes(userRole),
    [userRole],
  );

  const reloadDashNotifications = useCallback(async () => {
    try {
      const { data } = await api.get<DashboardNotificationRow[]>("dashboard/recent-notifications", {
        params: { limit: DASH_NOTIF_HISTORY_LIMIT },
      });
      const list = Array.isArray(data) ? data : [];
      setDashNotifications(list.map((n) => ({ ...n, scope: n.scope ?? "class" })));
    } catch {
      setDashNotifications([]);
    }
  }, []);

  const reloadSchoolDashNotifications = useCallback(async () => {
    try {
      const { data } = await api.get<DashboardNotificationRow[]>("dashboard/recent-school-notifications", {
        params: { limit: DASH_NOTIF_HISTORY_LIMIT },
      });
      const list = Array.isArray(data) ? data : [];
      setSchoolDashNotifications(list.map((n) => ({ ...n, scope: "school" as const })));
    } catch {
      setSchoolDashNotifications([]);
    }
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
        const { data } = await api.get<WeeklySpotlight[]>("dashboard/weekly-highlights");
        if (!Array.isArray(data)) {
          setWeeklySpotlights([]);
          setWeeklyLabel("");
          return;
        }
        setWeeklySpotlights(data);
        setWeeklyLabel(data[0]?.yearWeek || "");
      } catch {
        setWeeklySpotlights([]);
        setWeeklyLabel("");
      }
    })();
  }, []);

  useEffect(() => {
    if (!canViewRecentStudents) {
      setRecentStudents([]);
      return;
    }
    (async () => {
      try {
        const { data } = await api.get<RecentStudentRow[]>("dashboard/recent-students", { params: { limit: 4 } });
        setRecentStudents(Array.isArray(data) ? data : []);
      } catch {
        setRecentStudents([]);
      }
    })();
  }, [canViewRecentStudents]);

  useEffect(() => {
    void reloadDashNotifications();
    void reloadSchoolDashNotifications();
  }, [userRole, reloadDashNotifications, reloadSchoolDashNotifications]);

  useEffect(() => {
    if (!canComposeClassNotification) {
      setClassOptions([]);
      return;
    }
    (async () => {
      try {
        const { data } = await api.get<unknown>("classes");
        const list = unwrapData<Class[]>(data);
        if (!Array.isArray(list)) {
          setClassOptions([]);
          return;
        }
        setClassOptions(list.map((c) => ({ id: c.id, name: c.name })));
      } catch {
        setClassOptions([]);
      }
    })();
  }, [canComposeClassNotification]);

  const stats = useMemo(
    () =>
      [
        {
          title: "Tổng học sinh",
          value: counts.students.toLocaleString("vi-VN"),
          icon: Users,
          accent: "bg-primary/10 text-primary",
          to: "/students" as const,
        },
        {
          title: "Tổng giáo viên",
          value: counts.teachers.toLocaleString("vi-VN"),
          icon: GraduationCap,
          accent: "bg-emerald-100 text-emerald-700",
          to: "/teachers" as const,
        },
        {
          title: "Tổng lớp học",
          value: counts.classes.toLocaleString("vi-VN"),
          icon: School,
          accent: "bg-violet-100 text-violet-700",
          to: "/classes" as const,
        },
        {
          title: "Môn học",
          value: counts.subjects.toLocaleString("vi-VN"),
          icon: BookOpen,
          accent: "bg-amber-100 text-amber-800",
          to: "/subjects" as const,
        },
      ].map((s) => ({
        ...s,
        allowed: canOpenModule(userRole, s.to),
      })),
    [counts, userRole],
  );

  const sendClassNotificationFromDashboard = async () => {
    const cid = Number(composeClassId);
    if (!Number.isInteger(cid) || cid < 1 || !composeTitle.trim() || !composeMessage.trim()) return;
    setComposeSending(true);
    try {
      await api.post("notifications", {
        classId: cid,
        title: composeTitle.trim(),
        message: composeMessage.trim(),
      });
      setComposeTitle("");
      setComposeMessage("");
      await reloadDashNotifications();
    } catch (err) {
      alertApiError(
        err,
        "Không gửi được — chỉ quản trị/BGH hoặc GV được phép gửi tới lớp liên quan.",
        "Gửi thông báo",
      );
    } finally {
      setComposeSending(false);
    }
  };

  const deleteDashNotification = async (id: number) => {
    if (!window.confirm("Xóa vĩnh viễn thông báo này? Học sinh và lịch sử sẽ không còn thấy tin này.")) return;
    setDeletingNotifId(id);
    try {
      await api.delete(`notifications/${id}`);
      setDashNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      alertApiError(
        err,
        "Không xóa được — chỉ quản trị/BGH, hoặc GV (người gửi / GVCN lớp) được phép.",
        "Xóa thông báo",
      );
    } finally {
      setDeletingNotifId(null);
    }
  };

  const sendSchoolWideFromDashboard = async () => {
    if (!schoolComposeTitle.trim() || !schoolComposeMessage.trim()) return;
    setSchoolComposeSending(true);
    try {
      await api.post("school-notifications", {
        title: schoolComposeTitle.trim(),
        message: schoolComposeMessage.trim(),
      });
      setSchoolComposeTitle("");
      setSchoolComposeMessage("");
      await reloadSchoolDashNotifications();
    } catch (err) {
      alertApiError(err, "Chỉ quản trị hoặc BGH được gửi thông báo toàn trường.", "Gửi thông báo toàn trường");
    } finally {
      setSchoolComposeSending(false);
    }
  };

  const deleteSchoolDashNotification = async (id: number) => {
    if (!window.confirm("Xóa vĩnh viễn thông báo toàn trường này? Mọi tài khoản sẽ không còn thấy tin này.")) return;
    setDeletingSchoolNotifId(id);
    try {
      await api.delete(`school-notifications/${id}`);
      setSchoolDashNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      alertApiError(err, "Chỉ quản trị hoặc BGH được xóa thông báo toàn trường.", "Xóa thông báo");
    } finally {
      setDeletingSchoolNotifId(null);
    }
  };

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-5">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.25, 0.1, 0.25, 1] }}
        className="rounded-xl bg-gradient-to-br from-primary to-indigo-700 p-5 text-primary-foreground shadow-lg sm:p-6"
      >
        <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Xin chào, {welcomeName}</h2>
        <p className="mt-1.5 text-sm text-indigo-100 sm:text-base">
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
        className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4"
        variants={statContainer}
        initial="hidden"
        animate="show"
      >
        {stats.map((stat) => {
          const Icon = stat.icon;
          const cardInner = (
            <>
              <div className="mb-2 flex items-center justify-between">
                <div className={`rounded-lg p-2 ${stat.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
                {stat.allowed ? (
                  <ChevronRight className="h-4 w-4 shrink-0 text-gray-300 transition-colors group-hover:text-primary" aria-hidden />
                ) : null}
              </div>
              <h3 className="mb-0.5 text-xs font-medium text-gray-600">{stat.title}</h3>
              <p className="text-xl font-bold tabular-nums tracking-tight text-gray-900 sm:text-2xl">{stat.value}</p>
            </>
          );

          return (
            <motion.div key={stat.to} variants={statItem} className="min-h-[96px]">
              {stat.allowed ? (
                <Link
                  to={stat.to}
                  className="group block h-full rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  aria-label={`Mở ${stat.title}`}
                >
                  <Card padding={false} className="h-full p-4 transition-shadow group-hover:border-primary/20 group-hover:shadow-md">
                    {cardInner}
                  </Card>
                </Link>
              ) : (
                <div className="h-full" title="Bạn không có quyền mở mục này từ menu chính.">
                  <Card hover={false} padding={false} className="h-full p-4 opacity-85">
                    {cardInner}
                  </Card>
                </div>
              )}
            </motion.div>
          );
        })}
      </motion.div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card hover={false} className="!p-0 overflow-hidden lg:col-span-2">
          <div className="flex flex-col gap-2 border-b border-gray-100 bg-gray-50/90 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3.5">
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-gray-900 sm:text-lg">Lịch học hôm nay</h3>
              <p className="mt-0.5 text-xs text-gray-500 sm:text-sm">Tiết theo ngày trong tuần — đồng bộ module Thời khóa biểu</p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              {canOpenSchedule ? (
                <Link to="/schedule" className="text-sm font-medium text-primary hover:underline">
                  Mở TKB
                </Link>
              ) : null}
              <Calendar className="h-5 w-5 text-primary" aria-hidden />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50/80">
                <tr>
                  <th className="whitespace-nowrap px-4 py-2.5 text-xs font-semibold text-gray-700">Tiết</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-gray-700">Môn học</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-gray-700">Lớp</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-gray-700">Giáo viên</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-gray-700">Phòng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {todayRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-gray-500">
                      Không có tiết trong TKB cho hôm nay — cập nhật tại module Thời khóa biểu.
                    </td>
                  </tr>
                ) : (
                  todayRows.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-gray-50/90">
                      <td className="whitespace-nowrap px-4 py-2.5 text-sm text-gray-700">
                        Tiết {item.period}
                        <div className="text-xs text-gray-400">{PERIOD_LABELS[item.period] || ""}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="inline-block max-w-[180px] truncate rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary sm:max-w-none sm:whitespace-normal sm:px-3 sm:py-1 sm:text-sm">
                          {item.subject}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-sm text-gray-900">{item.class}</td>
                      <td className="max-w-[140px] truncate px-4 py-2.5 text-sm text-gray-600 sm:max-w-none" title={item.teacher}>
                        {item.teacher}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-sm text-gray-600">{item.room || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card hover={false} padding={false} className="flex min-h-[260px] flex-col overflow-hidden sm:min-h-0">
          <div className="border-b border-gray-100 bg-gradient-to-br from-slate-50 to-white px-4 py-3 sm:px-5">
            <h3 className="text-base font-semibold tracking-tight text-gray-900">Thông báo</h3>
            <p className="mt-1 text-xs leading-relaxed text-gray-500">
              Theo lớp hoặc toàn trường — mới nhất hiện trước. Học sinh xem nhanh thêm ở chuông trên góc.
            </p>
          </div>

          <div className="flex gap-1 border-b border-gray-100 bg-gray-100/70 p-1 sm:p-1.5" role="tablist" aria-label="Loại thông báo">
            <button
              type="button"
              role="tab"
              aria-selected={dashboardNotifTab === "class"}
              className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium transition-colors sm:gap-2 sm:px-3 ${
                dashboardNotifTab === "class"
                  ? "bg-white text-gray-900 shadow-sm ring-1 ring-gray-200/70"
                  : "text-gray-600 hover:bg-white/60 hover:text-gray-900"
              }`}
              onClick={() => setDashboardNotifTab("class")}
            >
              <Users className="h-4 w-4 shrink-0 opacity-80" aria-hidden />
              <span className="truncate">Theo lớp</span>
              {dashNotifications.length > 0 ? (
                <span className="shrink-0 rounded-full bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-indigo-800 sm:text-xs">
                  {dashNotifications.length}
                </span>
              ) : null}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={dashboardNotifTab === "school"}
              className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium transition-colors sm:gap-2 sm:px-3 ${
                dashboardNotifTab === "school"
                  ? "bg-white text-gray-900 shadow-sm ring-1 ring-gray-200/70"
                  : "text-gray-600 hover:bg-white/60 hover:text-gray-900"
              }`}
              onClick={() => setDashboardNotifTab("school")}
            >
              <Globe2 className="h-4 w-4 shrink-0 text-sky-600 opacity-90" aria-hidden />
              <span className="truncate">Toàn trường</span>
              {schoolDashNotifications.length > 0 ? (
                <span className="shrink-0 rounded-full bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-sky-900 sm:text-xs">
                  {schoolDashNotifications.length}
                </span>
              ) : null}
            </button>
          </div>

          <div
            role="tabpanel"
            className="min-h-[10rem] flex-1 overflow-y-auto overscroll-contain p-2 sm:max-h-[min(26rem,52vh)] sm:p-3"
          >
            {dashboardNotifTab === "class" ? (
              dashNotifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100 text-gray-400">
                    <History className="h-6 w-6" aria-hidden />
                  </div>
                  <p className="text-sm font-medium text-gray-600">Chưa có thông báo theo lớp</p>
                </div>
              ) : (
                <ul className="flex flex-col gap-2">
                  {dashNotifications.map((n) => (
                    <li
                      key={`class-${n.id}`}
                      title={new Date(n.createdAt).toLocaleString("vi-VN", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                      className={`rounded-xl border border-gray-100 bg-white py-2.5 pl-3 pr-2 shadow-sm transition-shadow hover:shadow-md sm:pl-3.5 ${
                        userRole === "STUDENT" && !n.read
                          ? "border-l-[3px] border-l-primary ring-1 ring-primary/10"
                          : "border-l-[3px] border-l-indigo-400"
                      }`}
                    >
                      <div className="flex gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold leading-snug text-gray-900">{n.title}</p>
                          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-gray-500">
                            <time className="font-medium text-gray-600" dateTime={n.createdAt}>
                              {formatNotificationRelative(n.createdAt)}
                            </time>
                            <span className="text-gray-300" aria-hidden>
                              ·
                            </span>
                            <span className="truncate">{n.className}</span>
                            <span className="text-gray-300" aria-hidden>
                              ·
                            </span>
                            <span className="truncate">{n.senderName || "—"}</span>
                            {userRole === "STUDENT" && !n.read ? (
                              <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                                Mới
                              </span>
                            ) : null}
                          </p>
                          <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-gray-600">{n.message}</p>
                        </div>
                        {canComposeClassNotification ? (
                          <button
                            type="button"
                            className="shrink-0 self-start rounded-lg p-2 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                            aria-label={`Xóa thông báo: ${n.title}`}
                            disabled={deletingNotifId === n.id}
                            onClick={() => void deleteDashNotification(n.id)}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </button>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )
            ) : schoolDashNotifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-400">
                  <Globe2 className="h-6 w-6" aria-hidden />
                </div>
                <p className="text-sm font-medium text-gray-600">Chưa có thông báo toàn trường</p>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {schoolDashNotifications.map((n) => (
                  <li
                    key={`school-${n.id}`}
                    title={new Date(n.createdAt).toLocaleString("vi-VN", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                    className={`rounded-xl border border-gray-100 bg-white py-2.5 pl-3 pr-2 shadow-sm transition-shadow hover:shadow-md sm:pl-3.5 ${
                      userRole === "STUDENT" && !n.read
                        ? "border-l-[3px] border-l-primary ring-1 ring-primary/10"
                        : "border-l-[3px] border-l-sky-500"
                    }`}
                  >
                    <div className="flex gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-800">
                            Toàn trường
                          </span>
                          <span className="text-sm font-semibold leading-snug text-gray-900">{n.title}</span>
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-gray-500">
                          <time className="font-medium text-gray-600" dateTime={n.createdAt}>
                            {formatNotificationRelative(n.createdAt)}
                          </time>
                          <span className="text-gray-300" aria-hidden>
                            ·
                          </span>
                          <span className="truncate">{n.senderName || "—"}</span>
                          {userRole === "STUDENT" && !n.read ? (
                            <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                              Mới
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-gray-600">{n.message}</p>
                      </div>
                      {canComposeSchoolWide ? (
                        <button
                          type="button"
                          className="shrink-0 self-start rounded-lg p-2 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                          aria-label={`Xóa thông báo toàn trường: ${n.title}`}
                          disabled={deletingSchoolNotifId === n.id}
                          onClick={() => void deleteSchoolDashNotification(n.id)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-gray-100 bg-gray-50/90 p-3 sm:p-4">
            {dashboardNotifTab === "class" && canComposeClassNotification ? (
              <div className="rounded-xl border border-indigo-100 bg-white p-3 shadow-sm ring-1 ring-indigo-50">
                <div className="mb-3 flex items-center gap-2 text-indigo-900">
                  <Megaphone className="h-4 w-4 shrink-0" aria-hidden />
                  <span className="text-sm font-semibold">Gửi nhanh tới lớp</span>
                </div>
                <div className="grid gap-2.5">
                  <label className="block text-xs font-medium text-gray-700">
                    Lớp
                    <select
                      value={composeClassId}
                      onChange={(e) => setComposeClassId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-gray-50/50 px-2.5 py-2 text-sm outline-none transition-colors focus:border-primary/30 focus:bg-white focus:ring-2 focus:ring-primary/20"
                    >
                      <option value="">Chọn lớp</option>
                      {classOptions.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-medium text-gray-700">
                    Tiêu đề
                    <input
                      type="text"
                      value={composeTitle}
                      onChange={(e) => setComposeTitle(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-gray-50/50 px-2.5 py-2 text-sm outline-none transition-colors focus:border-primary/30 focus:bg-white focus:ring-2 focus:ring-primary/20"
                      placeholder="Tiêu đề ngắn"
                    />
                  </label>
                  <label className="block text-xs font-medium text-gray-700">
                    Nội dung
                    <textarea
                      value={composeMessage}
                      onChange={(e) => setComposeMessage(e.target.value)}
                      rows={2}
                      className="mt-1 w-full resize-y rounded-lg border border-gray-200 bg-gray-50/50 px-2.5 py-2 text-sm outline-none transition-colors focus:border-primary/30 focus:bg-white focus:ring-2 focus:ring-primary/20"
                      placeholder="Lời nhắn…"
                    />
                  </label>
                </div>
                <MotionButton
                  type="button"
                  variant="primary"
                  className="mt-3 w-full py-2.5 text-sm font-medium"
                  disabled={
                    composeSending || !composeClassId || !composeTitle.trim() || !composeMessage.trim()
                  }
                  onClick={() => void sendClassNotificationFromDashboard()}
                >
                  {composeSending ? "Đang gửi…" : "Gửi thông báo lớp"}
                </MotionButton>
                <p className="mt-2 text-[11px] leading-relaxed text-gray-400">
                  Xóa tin: quản trị/BGH mọi tin; GV chỉ tin mình gửi hoặc GVCN lớp đó.
                </p>
              </div>
            ) : null}

            {dashboardNotifTab === "class" && !canComposeClassNotification ? (
              <p className="rounded-lg border border-dashed border-gray-200 bg-white/60 py-3 text-center text-xs leading-relaxed text-gray-500">
                Gửi theo lớp: quản trị, BGH hoặc GV (chủ nhiệm / TKB).
              </p>
            ) : null}

            {dashboardNotifTab === "school" && canComposeSchoolWide ? (
              <div className="rounded-xl border border-sky-200 bg-white p-3 shadow-sm ring-1 ring-sky-50">
                <div className="mb-3 flex items-center gap-2 text-sky-950">
                  <Globe2 className="h-4 w-4 shrink-0" aria-hidden />
                  <span className="text-sm font-semibold">Gửi thông báo toàn trường</span>
                </div>
                <div className="grid gap-2.5">
                  <label className="block text-xs font-medium text-gray-700">
                    Tiêu đề
                    <input
                      type="text"
                      value={schoolComposeTitle}
                      onChange={(e) => setSchoolComposeTitle(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-gray-50/50 px-2.5 py-2 text-sm outline-none transition-colors focus:border-sky-300 focus:bg-white focus:ring-2 focus:ring-sky-200/60"
                      placeholder="Tiêu đề ngắn"
                    />
                  </label>
                  <label className="block text-xs font-medium text-gray-700">
                    Nội dung
                    <textarea
                      value={schoolComposeMessage}
                      onChange={(e) => setSchoolComposeMessage(e.target.value)}
                      rows={2}
                      className="mt-1 w-full resize-y rounded-lg border border-gray-200 bg-gray-50/50 px-2.5 py-2 text-sm outline-none transition-colors focus:border-sky-300 focus:bg-white focus:ring-2 focus:ring-sky-200/60"
                      placeholder="Nội dung gửi toàn trường…"
                    />
                  </label>
                </div>
                <MotionButton
                  type="button"
                  variant="primary"
                  className="mt-3 w-full bg-sky-600 py-2.5 text-sm font-medium hover:bg-sky-700"
                  disabled={
                    schoolComposeSending || !schoolComposeTitle.trim() || !schoolComposeMessage.trim()
                  }
                  onClick={() => void sendSchoolWideFromDashboard()}
                >
                  {schoolComposeSending ? "Đang gửi…" : "Gửi toàn trường"}
                </MotionButton>
              </div>
            ) : null}

            {dashboardNotifTab === "school" && !canComposeSchoolWide ? (
              <p className="rounded-lg border border-dashed border-gray-200 bg-white/60 py-3 text-center text-xs leading-relaxed text-gray-500">
                Chỉ <strong className="font-medium text-gray-700">quản trị</strong> hoặc{" "}
                <strong className="font-medium text-gray-700">BGH</strong> được gửi hoặc xóa thông báo toàn trường.
              </p>
            ) : null}
          </div>
        </Card>
      </div>

      <div className="grid gap-3 sm:gap-4 lg:grid-cols-2 lg:items-start">
        <Card hover={false} padding={false} className="flex flex-col self-start p-3 sm:p-4">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">Điểm &amp; thành tích trong tuần</h3>
              {weeklyLabel ? (
                <p className="mt-0.5 text-[11px] leading-snug text-gray-500">Tuần {weeklyLabel} — GVCN cập nhật tại chi tiết lớp.</p>
              ) : (
                <p className="mt-0.5 text-[11px] leading-snug text-gray-500">GVCN cập nhật tại chi tiết lớp.</p>
              )}
            </div>
            <Award className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
          </div>
          <div className="flex max-h-44 flex-col gap-1.5 overflow-y-auto overscroll-contain pr-0.5 sm:max-h-48">
            {weeklySpotlights.length === 0 ? (
              <p className="text-xs leading-relaxed text-gray-500">
                Chưa có dữ liệu tuần này — nhập tại <span className="font-medium">Lớp → chi tiết lớp</span>.
              </p>
            ) : (
              weeklySpotlights.map((row) => {
                const avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(row.studentName)}&background=4F46E5&color=fff&size=64`;
                const scoreLine = row.scoreSummary.trim() || "—";
                const achLine = row.achievementSummary.trim();
                return (
                  <motion.div
                    key={row.id}
                    whileHover={{ scale: 1.005 }}
                    className="flex items-start gap-2 rounded-md bg-gray-50 px-2 py-1.5"
                  >
                    <img src={avatar} alt="" className="h-7 w-7 shrink-0 rounded-full ring-1 ring-white" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-gray-900">{row.studentName}</p>
                      <p className="text-[10px] text-gray-500">{row.className}</p>
                      {achLine ? (
                        <p className="mt-0.5 line-clamp-1 text-[10px] text-gray-600" title={achLine}>
                          {achLine}
                        </p>
                      ) : null}
                    </div>
                    <div className="max-w-[36%] shrink-0 text-right">
                      <p className="text-xs font-bold text-primary">{scoreLine}</p>
                      <p className="text-[9px] text-gray-500">NX</p>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </Card>

        <Card hover={false} padding={false} className="flex flex-col self-start p-3 sm:p-4">
          <h3 className="text-sm font-semibold text-gray-900">Học sinh mới thêm</h3>
          <p className="mb-2 text-[11px] leading-snug text-gray-500">Mới nhất trước (tối đa 4).</p>
          {!canViewRecentStudents ? (
            <p className="text-xs text-gray-500">Chỉ tài khoản có quyền module Học sinh mới xem danh sách này.</p>
          ) : recentStudents.length === 0 ? (
            <p className="text-xs text-gray-500">Chưa có học sinh — thêm tại module Học sinh.</p>
          ) : (
            <div className="flex max-h-44 flex-col gap-1 overflow-y-auto overscroll-contain pr-0.5 sm:max-h-48">
              {recentStudents.map((s) => (
                <motion.div
                  key={s.id}
                  whileHover={{ x: 2 }}
                  className="flex items-start gap-2 rounded-md bg-gray-50 px-2 py-1.5"
                >
                  <div className="rounded-md bg-primary/10 p-1">
                    <Users className="h-3.5 w-3.5 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-gray-900">{s.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10px] text-gray-500">
                      <span className="inline-flex items-center gap-0.5">
                        <Clock className="h-2.5 w-2.5 shrink-0" />
                        {s.className !== "—" ? <>Lớp {s.className}</> : <>Chưa xếp lớp</>}
                      </span>
                      <span className="font-mono text-[10px] text-gray-600">{s.studentCode}</span>
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
