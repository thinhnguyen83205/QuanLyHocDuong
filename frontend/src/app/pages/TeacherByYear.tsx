import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays } from "lucide-react";
import { api } from "../../lib/api";
import { Card } from "../components/Card";

interface TeacherOption {
  id: number;
  name: string;
  teacherCode: string;
}

interface TimetableRow {
  id: number;
  classId: number;
  className: string;
  teacherId: number;
  teacherName: string;
  teacherCode: string;
  subjectCode: string;
  academicYear: string;
  dayOfWeek: number;
  period: number;
  startTime: string;
  endTime: string;
}

function makeDefaultAcademicYear() {
  const now = new Date();
  const y = now.getFullYear();
  const start = now.getMonth() >= 8 ? y : y - 1;
  return `${start}-${start + 1}`;
}

function dayLabel(dayOfWeek: number) {
  return `Thứ ${dayOfWeek}`;
}

export default function TeacherByYear() {
  const [academicYear, setAcademicYear] = useState(makeDefaultAcademicYear);
  const [teacherId, setTeacherId] = useState<string>("");
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [rows, setRows] = useState<TimetableRow[]>([]);
  const [loading, setLoading] = useState(false);

  const loadTeachers = useCallback(async () => {
    try {
      const { data } = await api.get<TeacherOption[]>("teachers");
      setTeachers(Array.isArray(data) ? data : []);
    } catch {
      setTeachers([]);
    }
  }, []);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<TimetableRow[]>("timetable", {
        params: {
          academicYear,
          teacherId: teacherId || undefined,
        },
      });
      setRows(Array.isArray(data) ? data : []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [academicYear, teacherId]);

  useEffect(() => {
    void loadTeachers();
  }, [loadTeachers]);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const totalTeachers = useMemo(() => {
    return new Set(rows.map((r) => r.teacherId)).size;
  }, [rows]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-900">Giáo viên theo năm học</h2>
        <p className="mt-1 text-gray-600">Xem lịch giảng dạy đã lưu theo năm học từ bảng thời khóa biểu.</p>
      </div>

      <Card hover={false}>
        <div className="flex flex-col gap-4 md:flex-row md:items-end">
          <div className="min-w-[220px]">
            <label className="mb-2 block text-sm font-medium text-gray-700">Năm học</label>
            <input
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              placeholder="2025-2026"
              className="w-full rounded-xl border border-gray-200 px-3 py-2 font-mono outline-none focus:ring-2 focus:ring-primary/25"
            />
          </div>
          <div className="min-w-[260px] flex-1">
            <label className="mb-2 block text-sm font-medium text-gray-700">Giáo viên (tuỳ chọn)</label>
            <select
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            >
              <option value="">Tất cả giáo viên</option>
              {teachers.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.name} ({t.teacherCode})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => void loadRows()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
          >
            <CalendarDays className="h-4 w-4" />
            Lọc dữ liệu
          </button>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card hover={false}>
          <p className="text-sm text-gray-600">Năm học đang xem</p>
          <p className="mt-1 font-mono text-2xl font-bold text-gray-900">{academicYear}</p>
        </Card>
        <Card hover={false}>
          <p className="text-sm text-gray-600">Số bản ghi lịch dạy</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{rows.length}</p>
        </Card>
        <Card hover={false}>
          <p className="text-sm text-gray-600">Số giáo viên có lịch</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{totalTeachers}</p>
        </Card>
      </div>

      <Card hover={false} className="!p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left">
            <thead className="bg-gray-50">
              <tr className="text-xs uppercase tracking-wide text-gray-500">
                <th className="px-4 py-3">Năm học</th>
                <th className="px-4 py-3">Giáo viên</th>
                <th className="px-4 py-3">Mã GV</th>
                <th className="px-4 py-3">Lớp</th>
                <th className="px-4 py-3">Mã môn</th>
                <th className="px-4 py-3">Thứ</th>
                <th className="px-4 py-3">Tiết</th>
                <th className="px-4 py-3">Khung giờ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-gray-100 text-sm text-gray-700">
                  <td className="px-4 py-3 font-mono">{r.academicYear}</td>
                  <td className="px-4 py-3">{r.teacherName}</td>
                  <td className="px-4 py-3 font-mono text-xs">{r.teacherCode}</td>
                  <td className="px-4 py-3">{r.className}</td>
                  <td className="px-4 py-3 font-mono">{r.subjectCode}</td>
                  <td className="px-4 py-3">{dayLabel(r.dayOfWeek)}</td>
                  <td className="px-4 py-3">Tiết {r.period}</td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {r.startTime} - {r.endTime}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && rows.length === 0 ? (
          <div className="border-t border-gray-100 px-4 py-6 text-sm text-gray-500">
            Chưa có dữ liệu thời khóa biểu cho bộ lọc hiện tại.
          </div>
        ) : null}
      </Card>
    </div>
  );
}
