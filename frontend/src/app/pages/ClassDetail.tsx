import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { motion } from "framer-motion";
import { ArrowLeft, Calendar, GraduationCap, Users } from "lucide-react";
import { api } from "../../lib/api";
import { unwrapData } from "../../lib/apiEnvelope";
import { alertApiError } from "../../lib/httpError";
import { Card } from "../components/Card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/Table";

function localDateString(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

interface ClassMeta {
  id: number;
  name: string;
  grade: string | number;
  teacher: string;
  homeroomTeacher?: string;
  room: string;
  capacity: number;
  studentCount: number;
}

interface ClassStudentsResponse {
  class: ClassMeta;
  students: { id: number; name: string; email: string; gender: string; dateOfBirth: string; phone: string }[];
  total: number;
}

interface AttendanceRow {
  studentId: number;
  studentName: string;
  status: "present" | "absent" | null;
}

interface AttendanceResponse {
  classId: number;
  date: string;
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  unmarkedCount: number;
  rows: AttendanceRow[];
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

  const reloadAttendance = useCallback(async () => {
    if (!Number.isFinite(classId)) return;
    try {
      const { data } = await api.get<AttendanceResponse>("attendance", {
        params: { classId, date },
      });
      setAttendance(data);
    } catch {
      setAttendance(null);
    }
  }, [classId, date]);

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
        if (!cancelled) setAttendance(data);
      } catch {
        if (!cancelled) setAttendance(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [classId, date]);

  const rows = useMemo(() => {
    const students = classPayload?.students;
    if (!students?.length) return [];
    const statusById = new Map<number, AttendanceRow["status"]>();
    for (const r of attendance?.rows ?? []) {
      statusById.set(r.studentId, r.status);
    }
    return students.map((s) => ({
      studentId: s.id,
      studentName: s.name,
      status: statusById.get(s.id) ?? null,
    }));
  }, [classPayload, attendance]);

  const { present, absent, unmarked } = useMemo(() => {
    let p = 0;
    let a = 0;
    let u = 0;
    for (const r of rows) {
      if (r.status === "present") p += 1;
      else if (r.status === "absent") a += 1;
      else u += 1;
    }
    return { present: p, absent: a, unmarked: u };
  }, [rows]);

  const setStatus = async (studentId: number, status: "present" | "absent") => {
    setSavingId(studentId);
    try {
      await api.post("attendance", { studentId, date, status });
      await reloadAttendance();
    } catch (err) {
      alertApiError(err, "Không lưu được điểm danh.", "Điểm danh");
    } finally {
      setSavingId(null);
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

      <div className="grid gap-6 sm:grid-cols-3">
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
          <p className="text-sm text-gray-600">Vắng</p>
          <p className="text-2xl font-bold text-red-600">{absent}</p>
          {unmarked > 0 ? (
            <p className="mt-1 text-xs text-gray-500">Chưa ghi nhận: {unmarked}</p>
          ) : null}
        </Card>
      </div>

      <Table>
        <TableHeader>
          <tr>
            <TableHead>#</TableHead>
            <TableHead>Học sinh</TableHead>
            <TableHead>Trạng thái</TableHead>
            <TableHead className="text-right">Thao tác</TableHead>
          </tr>
        </TableHeader>
        <TableBody>
          {loading ? (
            <TableRow>
              <TableCell colSpan={4} className="py-10 text-center text-gray-500">
                Đang tải…
              </TableCell>
            </TableRow>
          ) : studentsError ? (
            <TableRow>
              <TableCell colSpan={4} className="py-10 text-center text-red-600">
                {studentsError}
              </TableCell>
            </TableRow>
          ) : rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="py-10 text-center text-gray-500">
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
                <TableCell className="text-right">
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
                  </div>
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
