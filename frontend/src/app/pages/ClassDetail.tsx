import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { motion } from "framer-motion";
import { ArrowLeft, Award, Calendar, GraduationCap, Megaphone, Trash2, Users } from "lucide-react";
import axios from "axios";
import { api } from "../../lib/api";
import { unwrapData } from "../../lib/apiEnvelope";
import { alertApiError } from "../../lib/httpError";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/Table";
import type { NotificationItem } from "../contexts/NotificationContext";

function localDateString(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getIsoYearWeek(d = new Date()): string {
  const z = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = z.getUTCDay() || 7;
  z.setUTCDate(z.getUTCDate() + 4 - dayNum);
  const year = z.getUTCFullYear();
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const weekNo = Math.ceil(((+z - +yearStart) / 86400000 + 1) / 7);
  return `${year}-W${String(weekNo).padStart(2, "0")}`;
}

interface ClassMeta {
  id: number;
  name: string;
  grade: string | number;
  teacher: string;
  homeroomTeacher?: string;
  homeroomTeacherId?: number | null;
  canEditWeeklyHighlights?: boolean;
  room: string;
  capacity: number;
  studentCount: number;
}

interface WeeklyStudentRow {
  id: number;
  name: string;
  scoreSummary: string;
  achievementSummary: string;
}

interface WeeklySheetResponse {
  yearWeek: string;
  students: WeeklyStudentRow[];
}

interface ClassStudentsResponse {
  class: ClassMeta;
  students: { id: number; name: string; email: string; gender: string; dateOfBirth: string; phone: string }[];
  total: number;
}

interface AttendanceRow {
  studentId: number;
  studentName: string;
  status: "present" | "absent" | "absent_permit" | null;
  markedByName?: string | null;
  markedAt?: string | null;
  reason?: string | null;
}

interface AttendanceResponse {
  classId: number;
  date: string;
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  absentPermitCount?: number;
  unmarkedCount: number;
  rows: (AttendanceRow & { createdByName?: string | null; createdAt?: string | null })[];
}

const ClassDetail = () => {
  const { id } = useParams<{ id: string }>();
  const classId = id ? Number(id) : NaN;

  const [date, setDate] = useState(() => localDateString());
  const [classPayload, setClassPayload] = useState<ClassStudentsResponse | null>(null);
  const [attendance, setAttendance] = useState<AttendanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [studentsError, setStudentsError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [userRole, setUserRole] = useState<string>(() => localStorage.getItem("userRole") || "");
  const [demoLoginNoToken, setDemoLoginNoToken] = useState(false);
  const [attendanceAuthError, setAttendanceAuthError] = useState<string | null>(null);
  const [notifyTitle, setNotifyTitle] = useState("");
  const [notifyBody, setNotifyBody] = useState("");
  const [notifySending, setNotifySending] = useState(false);
  const [notifyDeletingId, setNotifyDeletingId] = useState<number | null>(null);
  const [classNotifications, setClassNotifications] = useState<NotificationItem[]>([]);
  const [weekInput, setWeekInput] = useState(() => getIsoYearWeek());
  const [weekQuery, setWeekQuery] = useState(() => getIsoYearWeek());
  const [weeklyRows, setWeeklyRows] = useState<WeeklyStudentRow[]>([]);
  const [weeklyLoading, setWeeklyLoading] = useState(false);
  const [weeklySaving, setWeeklySaving] = useState(false);
  const isTeacher = userRole === "TEACHER";
  const isLeadership = userRole === "ADMIN" || userRole === "BGH";
  const staffReadClass =
    userRole === "ADMIN" || userRole === "BGH" || userRole === "STAFF" || userRole === "ACCOUNTANT";
  const canSendClassNotification = userRole === "TEACHER" || userRole === "ADMIN" || userRole === "BGH";

  useEffect(() => {
    setUserRole(localStorage.getItem("userRole") || "");
    const logged = localStorage.getItem("isLoggedIn") === "true";
    const token = !!localStorage.getItem("accessToken");
    setDemoLoginNoToken(logged && !token);
  }, []);

  const reloadAttendance = useCallback(async () => {
    if (!Number.isFinite(classId)) return;
    try {
      setAttendanceAuthError(null);
      const { data } = await api.get<AttendanceResponse>("attendance", {
        params: { classId, date },
      });
      setAttendance(data);
    } catch (err) {
      setAttendance(null);
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        setAttendanceAuthError("Điểm danh yêu cầu đăng nhập qua API (Bearer token). Hãy đăng xuất và đăng nhập lại khi backend đang chạy.");
      }
    }
  }, [classId, date]);

  useEffect(() => {
    setWeekInput(getIsoYearWeek());
    setWeekQuery(getIsoYearWeek());
  }, [classId]);

  useEffect(() => {
    if (!classPayload || demoLoginNoToken || !Number.isFinite(classId)) return;
    let cancelled = false;
    setWeeklyLoading(true);
    api
      .get<WeeklySheetResponse>(`classes/${classId}/weekly-highlights`, { params: { yearWeek: weekQuery } })
      .then(({ data }) => {
        if (cancelled) return;
        setWeeklyRows(Array.isArray(data.students) ? data.students : []);
        setWeekInput(data.yearWeek);
      })
      .catch(() => {
        if (!cancelled) setWeeklyRows([]);
      })
      .finally(() => {
        if (!cancelled) setWeeklyLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [classPayload, classId, weekQuery, demoLoginNoToken]);

  useEffect(() => {
    if (!Number.isFinite(classId)) return;
    let cancelled = false;
    setLoading(true);
    setStudentsError(null);
    api
      .get<unknown>(`classes/${classId}`)
      .then(({ data }) => {
        if (cancelled) return;
        const payload = unwrapData<ClassStudentsResponse>(data);
        if (payload && payload.class && Array.isArray(payload.students)) {
          setClassPayload(payload);
        } else {
          setClassPayload(null);
          setStudentsError("Dữ liệu lớp không hợp lệ.");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setClassPayload(null);
          setStudentsError("Không tải được danh sách lớp.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [classId]);

  useEffect(() => {
    if (!Number.isFinite(classId)) return;
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get<AttendanceResponse>("attendance", {
          params: { classId, date },
        });
        if (!cancelled) {
          setAttendanceAuthError(null);
          setAttendance(data);
        }
      } catch (err) {
        if (!cancelled) {
          setAttendance(null);
          if (axios.isAxiosError(err) && err.response?.status === 401) {
            setAttendanceAuthError(
              "Điểm danh yêu cầu đăng nhập qua API (Bearer token). Hãy đăng xuất và đăng nhập lại khi backend đang chạy."
            );
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [classId, date]);

  useEffect(() => {
    if ((!isTeacher && !staffReadClass) || !Number.isFinite(classId) || demoLoginNoToken) return;
    let cancelled = false;
    api
      .get<NotificationItem[]>("notifications", { params: { classId } })
      .then(({ data }) => {
        if (!cancelled && Array.isArray(data)) setClassNotifications(data);
      })
      .catch(() => {
        if (!cancelled) setClassNotifications([]);
      });
    return () => {
      cancelled = true;
    };
  }, [classId, isTeacher, staffReadClass, demoLoginNoToken]);

  const sendClassNotification = async () => {
    if (!Number.isFinite(classId) || !notifyTitle.trim() || !notifyBody.trim()) return;
    setNotifySending(true);
    try {
      await api.post("notifications", {
        classId,
        title: notifyTitle.trim(),
        message: notifyBody.trim(),
      });
      setNotifyTitle("");
      setNotifyBody("");
      const { data } = await api.get<NotificationItem[]>("notifications", { params: { classId } });
      setClassNotifications(Array.isArray(data) ? data : []);
    } catch (err) {
      alertApiError(err, "Không gửi được thông báo — kiểm tra quyền GV / token.", "Gửi thông báo");
    } finally {
      setNotifySending(false);
    }
  };

  const removeClassNotification = async (notificationId: number) => {
    if (!window.confirm("Xóa vĩnh viễn thông báo này khỏi lớp?")) return;
    if (!Number.isFinite(classId)) return;
    setNotifyDeletingId(notificationId);
    try {
      await api.delete(`notifications/${notificationId}`);
      const { data } = await api.get<NotificationItem[]>("notifications", { params: { classId } });
      setClassNotifications(Array.isArray(data) ? data : []);
    } catch (err) {
      alertApiError(
        err,
        "Không xóa được — chỉ quản trị/BGH, hoặc GV (người gửi / GVCN lớp) được phép.",
        "Xóa thông báo",
      );
    } finally {
      setNotifyDeletingId(null);
    }
  };

  const rows = useMemo(() => {
    const students = classPayload?.students;
    if (!students?.length) return [];
    const metaById = new Map<
      number,
      {
        status: AttendanceRow["status"];
        markedByName?: string | null;
        markedAt?: string | null;
        reason?: string | null;
      }
    >();
    for (const r of attendance?.rows ?? []) {
      const apiRow = r as AttendanceRow & { createdByName?: string | null; createdAt?: string | null };
      metaById.set(r.studentId, {
        status: r.status,
        markedByName: apiRow.createdByName ?? r.markedByName ?? null,
        markedAt: apiRow.createdAt ?? r.markedAt ?? null,
        reason: r.reason ?? null,
      });
    }
    return students.map((s) => {
      const m = metaById.get(s.id);
      return {
        studentId: s.id,
        studentName: s.name,
        status: m?.status ?? null,
        markedByName: m?.markedByName ?? null,
        markedAt: m?.markedAt ?? null,
        reason: m?.reason ?? null,
      };
    });
  }, [classPayload, attendance]);

  const { present, absent, absentPermit, unmarked } = useMemo(() => {
    let p = 0;
    let a = 0;
    let ap = 0;
    let u = 0;
    for (const r of rows) {
      if (r.status === "present") p += 1;
      else if (r.status === "absent_permit") ap += 1;
      else if (r.status === "absent") a += 1;
      else u += 1;
    }
    return { present: p, absent: a, absentPermit: ap, unmarked: u };
  }, [rows]);

  const setStatus = async (studentId: number, status: "present" | "absent" | "absent_permit") => {
    setSavingId(studentId);
    try {
      let reason: string | undefined;
      if (status === "absent_permit") {
        const r = window.prompt("Lý do nghỉ có phép (bắt buộc):", "Có phép");
        if (!r || r.trim().length < 2) {
          alert("Cần lý do tối thiểu 2 ký tự.");
          return;
        }
        reason = r.trim();
      }
      await api.post("attendance", { studentId, classId, date, status, ...(reason ? { reason } : {}) });
      await reloadAttendance();
    } catch (err) {
      alertApiError(err, "Không lưu được điểm danh.", "Điểm danh");
    } finally {
      setSavingId(null);
    }
  };

  const patchWeeklyRow = (studentId: number, field: "scoreSummary" | "achievementSummary", value: string) => {
    setWeeklyRows((prev) => prev.map((r) => (r.id === studentId ? { ...r, [field]: value } : r)));
  };

  const saveWeeklyHighlights = async () => {
    if (!Number.isFinite(classId) || !classPayload?.class?.canEditWeeklyHighlights) return;
    setWeeklySaving(true);
    try {
      const { data } = await api.put<WeeklySheetResponse>(`classes/${classId}/weekly-highlights`, {
        yearWeek: weekQuery,
        entries: weeklyRows.map((r) => ({
          studentId: r.id,
          scoreSummary: r.scoreSummary,
          achievementSummary: r.achievementSummary,
        })),
      });
      setWeeklyRows(Array.isArray(data.students) ? data.students : []);
      setWeekInput(data.yearWeek);
      setWeekQuery(data.yearWeek);
    } catch (err) {
      alertApiError(err, "Không lưu được — chỉ GVCN lớp này (hoặc quản trị/BGH) mới được phép.", "Điểm & thành tích tuần");
    } finally {
      setWeeklySaving(false);
    }
  };

  if (!Number.isFinite(classId)) {
    return (
      <Card hover={false}>
        <p className="text-sm text-gray-600">Mã lớp không hợp lệ.</p>
        <Link to="/classes" className="mt-4 inline-block text-primary hover:underline">
          ← Quay lại danh sách lớp
        </Link>
      </Card>
    );
  }

  const meta = classPayload?.class;
  const total = classPayload?.total ?? classPayload?.students?.length ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <Link
            to="/classes"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-700 shadow-sm transition-colors hover:bg-gray-50"
            aria-label="Quay lại danh sách lớp"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">
              {meta?.name ?? (loading ? "Đang tải…" : "Lớp học")}
            </h1>
            {meta ? (
              <p className="mt-1 text-sm text-gray-600">
                Khối {meta.grade}
                {meta.room ? ` · Phòng ${meta.room}` : ""}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <Calendar className="h-4 w-4 text-primary" />
            <span>Ngày</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/25"
            />
          </label>
        </div>
      </div>

      {studentsError && !loading ? (
        <Card hover={false} className="border-red-200 bg-red-50">
          <p className="text-sm text-red-800">{studentsError}</p>
        </Card>
      ) : null}

      {attendanceAuthError ? (
        <Card hover={false} className="border-red-200 bg-red-50">
          <p className="text-sm text-red-800">{attendanceAuthError}</p>
        </Card>
      ) : null}

      {demoLoginNoToken ? (
        <Card hover={false} className="border-amber-200 bg-amber-50">
          <p className="text-sm text-amber-900">
            Bạn đang dùng đăng nhập demo offline — không có token API. Đăng xuất và đăng nhập lại khi backend chạy để
            xem / điểm danh.
          </p>
        </Card>
      ) : null}

      {isLeadership || staffReadClass ? (
        <Card hover={false} className="border-sky-200 bg-sky-50">
          <p className="text-sm font-medium text-sky-900">
            Tài khoản {isLeadership ? "quản trị / BGH" : "văn phòng / kế toán"}
          </p>
          <p className="mt-1 text-sm text-sky-800">
            Bạn có thể xem điểm danh. Chỉ <strong>giáo viên (TEACHER)</strong> mới được ghi nhận có mặt / vắng / nghỉ có phép
            — thao tác này bị khóa phía server.
          </p>
        </Card>
      ) : null}

      {meta ? (
        <Card hover={false} className="flex flex-wrap items-center gap-4 border-primary/15 bg-primary/[0.04]">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/15">
            <GraduationCap className="h-6 w-6 text-primary" />
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Giáo viên chủ nhiệm</p>
            <p className="text-lg font-semibold text-gray-900">{meta.homeroomTeacher ?? meta.teacher}</p>
          </div>
        </Card>
      ) : null}

      {classPayload && !demoLoginNoToken ? (
        <Card hover={false} className="space-y-4 border-emerald-100 bg-emerald-50/25">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100">
                <Award className="h-5 w-5 text-emerald-700" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Điểm &amp; thành tích trong tuần</h2>
                <p className="mt-1 text-sm text-gray-600">
                  Tuần theo ISO (ví dụ {getIsoYearWeek()}) — dùng cho thẻ trên Tổng quan.{" "}
                  {meta?.canEditWeeklyHighlights
                    ? "Bạn có quyền chỉnh sửa."
                    : "Bạn chỉ xem; GVCN hoặc quản trị/BGH mới ghi được."}
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-sm text-gray-700">
              Mã tuần
              <input
                type="text"
                value={weekInput}
                onChange={(e) => setWeekInput(e.target.value)}
                spellCheck={false}
                className="mt-1 block w-36 rounded-xl border border-gray-200 bg-white px-3 py-2 font-mono text-sm outline-none focus:ring-2 focus:ring-primary/25"
                placeholder="2026-W21"
              />
            </label>
            <MotionButton type="button" variant="secondary" disabled={weeklyLoading} onClick={() => setWeekQuery(weekInput.trim())}>
              Xem tuần
            </MotionButton>
            <MotionButton
              type="button"
              variant="ghost"
              disabled={weeklyLoading}
              onClick={() => {
                const w = getIsoYearWeek();
                setWeekInput(w);
                setWeekQuery(w);
              }}
            >
              Tuần hiện tại
            </MotionButton>
            {weeklyLoading ? <span className="self-center text-sm text-gray-500">Đang tải…</span> : null}
          </div>
          {weeklyRows.length === 0 && !weeklyLoading ? (
            <p className="text-sm text-gray-500">Lớp chưa có học sinh hoặc chưa có dòng nào cho tuần này.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead className="border-b border-gray-200 bg-gray-50">
                  <tr>
                    <th className="px-3 py-2 font-semibold text-gray-700">Học sinh</th>
                    <th className="px-3 py-2 font-semibold text-gray-700">Điểm / nhận xét tuần</th>
                    <th className="px-3 py-2 font-semibold text-gray-700">Thành tích tuần</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {weeklyRows.map((r) => (
                    <tr key={r.id}>
                      <td className="px-3 py-2 font-medium text-gray-900">{r.name}</td>
                      <td className="px-3 py-2 align-top">
                        {meta?.canEditWeeklyHighlights ? (
                          <textarea
                            value={r.scoreSummary}
                            onChange={(e) => patchWeeklyRow(r.id, "scoreSummary", e.target.value)}
                            rows={2}
                            className="w-full resize-y rounded-lg border border-gray-200 px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                            placeholder="Ví dụ: TB 8.5, chuyên cần tốt…"
                          />
                        ) : (
                          <span className="text-gray-800">{r.scoreSummary.trim() || "—"}</span>
                        )}
                      </td>
                      <td className="px-3 py-2 align-top">
                        {meta?.canEditWeeklyHighlights ? (
                          <textarea
                            value={r.achievementSummary}
                            onChange={(e) => patchWeeklyRow(r.id, "achievementSummary", e.target.value)}
                            rows={2}
                            className="w-full resize-y rounded-lg border border-gray-200 px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                            placeholder="Ví dụ: Tham gia hội thảo…"
                          />
                        ) : (
                          <span className="text-gray-800">{r.achievementSummary.trim() || "—"}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {meta?.canEditWeeklyHighlights ? (
            <MotionButton type="button" variant="primary" disabled={weeklySaving || weeklyLoading} onClick={() => void saveWeeklyHighlights()}>
              {weeklySaving ? "Đang lưu…" : "Lưu điểm & thành tích tuần"}
            </MotionButton>
          ) : null}
        </Card>
      ) : null}

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Card hover={false}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Users className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Tổng học sinh</p>
              <p className="text-2xl font-bold text-gray-900">{total}</p>
            </div>
          </div>
        </Card>
        <Card hover={false}>
          <p className="text-sm text-gray-600">Có mặt hôm nay</p>
          <p className="text-2xl font-bold text-emerald-600">{present}</p>
        </Card>
        <Card hover={false}>
          <p className="text-sm text-gray-600">Vắng (không phép)</p>
          <p className="text-2xl font-bold text-red-600">{absent}</p>
        </Card>
        <Card hover={false}>
          <p className="text-sm text-gray-600">Nghỉ có phép</p>
          <p className="text-2xl font-bold text-amber-600">{absentPermit}</p>
          {unmarked > 0 ? (
            <p className="mt-1 text-xs text-gray-500">Chưa ghi nhận: {unmarked}</p>
          ) : null}
        </Card>
      </div>

      {canSendClassNotification && !demoLoginNoToken ? (
        <Card hover={false} className="space-y-4 border-indigo-100 bg-indigo-50/40">
          <div className="flex items-center gap-2 text-indigo-900">
            <Megaphone className="h-5 w-5 shrink-0" />
            <h2 className="text-lg font-semibold">Gửi thông báo tới cả lớp</h2>
          </div>
          <p className="text-sm text-gray-600">
            Học sinh trong lớp nhận ngay qua Socket.IO (room theo lớp). Tiêu đề và nội dung bắt buộc.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-gray-700 sm:col-span-2">
              Tiêu đề
              <input
                type="text"
                value={notifyTitle}
                onChange={(e) => setNotifyTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
                placeholder="Ví dụ: Họp phụ huynh"
              />
            </label>
            <label className="block text-sm text-gray-700 sm:col-span-2">
              Nội dung
              <textarea
                value={notifyBody}
                onChange={(e) => setNotifyBody(e.target.value)}
                rows={3}
                className="mt-1 w-full resize-y rounded-xl border border-gray-200 bg-white px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
                placeholder="Nội dung chi tiết…"
              />
            </label>
          </div>
          <MotionButton
            type="button"
            variant="primary"
            disabled={notifySending || !notifyTitle.trim() || !notifyBody.trim()}
            onClick={() => void sendClassNotification()}
          >
            {notifySending ? "Đang gửi…" : "Gửi thông báo"}
          </MotionButton>
          {classNotifications.length > 0 ? (
            <div className="border-t border-indigo-100 pt-4">
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">Đã gửi gần đây</p>
              <ul className="max-h-40 space-y-2 overflow-y-auto text-sm">
                {classNotifications.slice(0, 8).map((n) => (
                  <li key={n.id} className="flex items-start gap-2 rounded-lg bg-white/80 px-2 py-1.5 text-gray-800 shadow-sm sm:px-3 sm:py-2">
                    <div className="min-w-0 flex-1">
                      <span className="font-medium">{n.title}</span>
                      <span className="text-gray-500"> — {new Date(n.createdAt).toLocaleString("vi-VN")}</span>
                    </div>
                    <button
                      type="button"
                      className="shrink-0 rounded-md p-1 text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                      aria-label="Xóa thông báo"
                      disabled={notifyDeletingId === n.id}
                      onClick={() => void removeClassNotification(n.id)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>
      ) : null}

      <Table>
        <TableHeader>
          <tr>
            <TableHead>#</TableHead>
            <TableHead>Học sinh</TableHead>
            <TableHead>Trạng thái</TableHead>
            <TableHead>Ghi nhận bởi</TableHead>
            <TableHead>Thời gian</TableHead>
            <TableHead className="text-right">Thao tác</TableHead>
          </tr>
        </TableHeader>
        <TableBody>
          {loading ? (
            <TableRow>
              <TableCell colSpan={6} className="py-10 text-center text-gray-500">
                Đang tải…
              </TableCell>
            </TableRow>
          ) : studentsError ? (
            <TableRow>
              <TableCell colSpan={6} className="py-10 text-center text-red-600">
                {studentsError}
              </TableCell>
            </TableRow>
          ) : rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="py-10 text-center text-gray-500">
                Lớp chưa có học sinh.
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row, index) => (
              <TableRow key={row.studentId}>
                <TableCell className="text-gray-500">{index + 1}</TableCell>
                <TableCell className="font-medium text-gray-900">{row.studentName}</TableCell>
                <TableCell>
                  {row.status === "present" ? (
                    <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-sm font-medium text-emerald-800">
                      Có mặt
                    </span>
                  ) : row.status === "absent_permit" ? (
                    <span className="inline-flex max-w-[220px] flex-col gap-0.5 rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-900">
                      <span>Nghỉ có phép</span>
                      {row.reason ? (
                        <span className="max-w-[200px] truncate text-xs font-normal" title={row.reason}>
                          {row.reason}
                        </span>
                      ) : null}
                    </span>
                  ) : row.status === "absent" ? (
                    <span className="inline-flex rounded-full bg-red-100 px-3 py-1 text-sm font-medium text-red-800">
                      Vắng
                    </span>
                  ) : (
                    <span className="inline-flex rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-600">
                      Chưa ghi nhận
                    </span>
                  )}
                </TableCell>
                <TableCell className="max-w-[160px] truncate text-sm text-gray-700" title={row.markedByName || undefined}>
                  {row.markedByName || "—"}
                </TableCell>
                <TableCell className="whitespace-nowrap text-sm text-gray-600">
                  {row.markedAt
                    ? new Date(row.markedAt).toLocaleString("vi-VN", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })
                    : "—"}
                </TableCell>
                <TableCell className="text-right">
                  {isTeacher ? (
                    <div className="flex justify-end gap-2">
                      <motion.button
                        type="button"
                        disabled={savingId === row.studentId}
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setStatus(row.studentId, "present")}
                        className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Có mặt
                      </motion.button>
                      <motion.button
                        type="button"
                        disabled={savingId === row.studentId}
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setStatus(row.studentId, "absent")}
                        className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-red-700 disabled:opacity-50"
                      >
                        Vắng
                      </motion.button>
                      <motion.button
                        type="button"
                        disabled={savingId === row.studentId}
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => void setStatus(row.studentId, "absent_permit")}
                        className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-amber-700 disabled:opacity-50"
                      >
                        Có phép
                      </motion.button>
                    </div>
                  ) : (
                    <span className="text-xs text-gray-400">
                      {staffReadClass ? "Chỉ GV điểm danh" : "Không có quyền điểm danh"}
                    </span>
                  )}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
};

export default ClassDetail;
