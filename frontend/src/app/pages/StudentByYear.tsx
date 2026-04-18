import { useMemo, useState, useEffect, useCallback } from "react";
import { CalendarDays, Eye, Printer } from "lucide-react";
import { api } from "../../lib/api";
import { Card } from "../components/Card";
import Modal from "../components/Modal";
import { MotionButton } from "../components/MotionButton";

interface StudentRow {
  studentId: number;
  studentCode: string;
  fullName: string;
  className: string;
  classId: number | null;
  academicYear: string;
  conduct: string | null;
  gpa: number | null;
  absenceCount: number;
  subjectScores: Record<string, unknown> | null;
  achievement8Week: string | null;
  achievementMidterm: string | null;
  achievementFinal: string | null;
  recordId: number | null;
}

function makeDefaultAcademicYear() {
  const now = new Date();
  const y = now.getFullYear();
  const start = now.getMonth() >= 8 ? y : y - 1;
  return `${start}-${start + 1}`;
}

export default function StudentByYear() {
  const [academicYear, setAcademicYear] = useState(makeDefaultAcademicYear);
  const [selectedClass, setSelectedClass] = useState("");
  const [rows, setRows] = useState<StudentRow[]>([]);
  const [classOptions, setClassOptions] = useState<string[]>([]);
  const [viewingRow, setViewingRow] = useState<StudentRow | null>(null);
  const [loading, setLoading] = useState(false);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<StudentRow[]>("students/by-year", {
        params: {
          academicYear,
          className: selectedClass || undefined,
        },
      });
      setRows(Array.isArray(data) ? data : []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [academicYear, selectedClass]);

  const loadClassOptions = useCallback(async () => {
    try {
      const { data } = await api.get<string[]>("meta/class-names");
      setClassOptions(Array.isArray(data) ? data : []);
    } catch {
      setClassOptions([]);
    }
  }, []);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  useEffect(() => {
    void loadClassOptions();
  }, [loadClassOptions]);

  const filteredRows = rows;

  const onLeaveCount = useMemo(
    () => filteredRows.filter((r) => Number(r.absenceCount || 0) > 0).length,
    [filteredRows],
  );

  const printYearResult = (row: StudentRow) => {
    const scoreRows = Object.entries(row.subjectScores || {})
      .map(([subject, score]) => `<tr><td style="padding:6px 10px;border:1px solid #ddd;">${subject}</td><td style="padding:6px 10px;border:1px solid #ddd;">${String(score)}</td></tr>`)
      .join("");
    const html = `
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Hoc ba nam hoc ${academicYear}</title>
      </head>
      <body style="font-family:Arial,sans-serif;padding:20px;">
        <h2>HOC BA NAM HOC ${academicYear}</h2>
        <p><strong>Ma HS:</strong> ${row.studentCode}</p>
        <p><strong>Ho ten:</strong> ${row.fullName}</p>
        <p><strong>Lop:</strong> ${row.className}</p>
        <p><strong>GPA:</strong> ${row.gpa ?? "—"}</p>
        <p><strong>Hanh kiem:</strong> ${row.conduct || "—"}</p>
        <p><strong>So ngay vang:</strong> ${row.absenceCount}</p>
        <h3>Diem tung mon</h3>
        <table style="border-collapse:collapse;min-width:420px;">
          <thead>
            <tr><th style="padding:6px 10px;border:1px solid #ddd;">Mon hoc</th><th style="padding:6px 10px;border:1px solid #ddd;">Diem</th></tr>
          </thead>
          <tbody>${scoreRows || `<tr><td colspan="2" style="padding:6px 10px;border:1px solid #ddd;">Chua co du lieu</td></tr>`}</tbody>
        </table>
        <h3>Thanh tich</h3>
        <p><strong>8 tuan:</strong> ${row.achievement8Week || "—"}</p>
        <p><strong>Giua ky:</strong> ${row.achievementMidterm || "—"}</p>
        <p><strong>Cuoi nam:</strong> ${row.achievementFinal || "—"}</p>
      </body>
      </html>
    `;
    const w = window.open("", "_blank", "width=900,height=700");
    if (!w) return;
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    w.print();
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-900">Học sinh theo năm học</h2>
        <p className="mt-1 text-gray-600">Lọc danh sách học sinh theo niên khóa và lớp.</p>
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
            <label className="mb-2 block text-sm font-medium text-gray-700">Lớp (tuỳ chọn)</label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            >
              <option value="">Tất cả lớp</option>
              {classOptions.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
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
            Làm mới dữ liệu
          </button>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card hover={false}>
          <p className="text-sm text-gray-600">Năm học đang xem</p>
          <p className="mt-1 font-mono text-2xl font-bold text-gray-900">{academicYear}</p>
        </Card>
        <Card hover={false}>
          <p className="text-sm text-gray-600">Số hồ sơ học sinh</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{filteredRows.length}</p>
        </Card>
        <Card hover={false}>
          <p className="text-sm text-gray-600">Số học sinh có ngày nghỉ</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{onLeaveCount}</p>
        </Card>
      </div>

      <Card hover={false} className="!p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead className="bg-gray-50">
              <tr className="text-xs uppercase tracking-wide text-gray-500">
                <th className="px-4 py-3">Mã HS</th>
                <th className="px-4 py-3">Họ tên</th>
                <th className="px-4 py-3">Lớp</th>
                <th className="px-4 py-3">Điểm từng môn</th>
                <th className="px-4 py-3">Hạnh kiểm</th>
                <th className="px-4 py-3">Thành tích 8 tuần</th>
                <th className="px-4 py-3">Giữa kỳ</th>
                <th className="px-4 py-3">Cuối năm</th>
                <th className="px-4 py-3">GPA</th>
                <th className="px-4 py-3">Vắng</th>
                <th className="px-4 py-3 text-right">Học bạ</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((r) => (
                <tr key={r.studentId} className="border-t border-gray-100 text-sm text-gray-700">
                  <td className="px-4 py-3 font-mono text-xs">{r.studentCode}</td>
                  <td className="px-4 py-3">{r.fullName}</td>
                  <td className="px-4 py-3">{r.className}</td>
                  <td className="px-4 py-3">
                    {r.subjectScores && Object.keys(r.subjectScores).length > 0 ? (
                      <div className="max-w-[280px] truncate text-xs text-gray-700">
                        {Object.entries(r.subjectScores)
                          .map(([k, v]) => `${k}: ${String(v)}`)
                          .join(" | ")}
                      </div>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3">{r.conduct || "—"}</td>
                  <td className="px-4 py-3">{r.achievement8Week || "—"}</td>
                  <td className="px-4 py-3">{r.achievementMidterm || "—"}</td>
                  <td className="px-4 py-3">{r.achievementFinal || "—"}</td>
                  <td className="px-4 py-3">{r.gpa ?? "—"}</td>
                  <td className="px-4 py-3">{r.absenceCount}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-1 text-xs hover:bg-gray-50"
                      onClick={() => setViewingRow(r)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Xem chi tiết
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && filteredRows.length === 0 ? (
          <div className="border-t border-gray-100 px-4 py-6 text-sm text-gray-500">
            Chưa có học sinh theo bộ lọc hiện tại.
          </div>
        ) : null}
      </Card>

      <Modal
        isOpen={viewingRow != null}
        onClose={() => setViewingRow(null)}
        title={viewingRow ? `Học bạ năm học - ${viewingRow.fullName}` : "Học bạ năm học"}
        size="xl"
      >
        {viewingRow ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
                <p className="text-xs text-gray-500">Mã học sinh</p>
                <p className="font-mono text-sm font-semibold text-gray-800">{viewingRow.studentCode}</p>
              </div>
              <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
                <p className="text-xs text-gray-500">Họ tên</p>
                <p className="text-sm font-semibold text-gray-800">{viewingRow.fullName}</p>
              </div>
              <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
                <p className="text-xs text-gray-500">Lớp / năm học</p>
                <p className="text-sm font-semibold text-gray-800">
                  {viewingRow.className} - {academicYear}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
              <p className="text-sm font-medium text-gray-800">Điểm từng môn</p>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {Object.entries(viewingRow.subjectScores || {}).map(([subject, score]) => (
                <div key={subject} className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2">
                  <span className="text-sm text-gray-700">{subject}</span>
                  <span className="text-sm font-semibold text-gray-900">{String(score)}</span>
                </div>
              ))}
              {(!viewingRow.subjectScores || Object.keys(viewingRow.subjectScores).length === 0) ? (
                <p className="text-sm text-gray-500">Chưa có dữ liệu điểm từng môn.</p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="text-sm">
                  <span className="mb-1 block font-medium text-gray-700">GPA</span>
                  <div className="w-full rounded-xl border border-gray-200 px-3 py-2">{viewingRow.gpa ?? "—"}</div>
                </div>
                <div className="text-sm">
                  <span className="mb-1 block font-medium text-gray-700">Số ngày vắng</span>
                  <div className="w-full rounded-xl border border-gray-200 px-3 py-2">{viewingRow.absenceCount}</div>
                </div>
              </div>
              <div className="text-sm">
                <span className="mb-1 block font-medium text-gray-700">Hạnh kiểm</span>
                <div className="w-full rounded-xl border border-gray-200 px-3 py-2">{viewingRow.conduct || "—"}</div>
              </div>
              <div className="text-sm">
                <span className="mb-1 block font-medium text-gray-700">Thành tích 8 tuần</span>
                <div className="w-full rounded-xl border border-gray-200 px-3 py-2">{viewingRow.achievement8Week || "—"}</div>
              </div>
              <div className="text-sm">
                <span className="mb-1 block font-medium text-gray-700">Thành tích giữa kỳ</span>
                <div className="w-full rounded-xl border border-gray-200 px-3 py-2">{viewingRow.achievementMidterm || "—"}</div>
              </div>
              <div className="text-sm md:col-span-2">
                <span className="mb-1 block font-medium text-gray-700">Thành tích cuối năm</span>
                <div className="w-full rounded-xl border border-gray-200 px-3 py-2">{viewingRow.achievementFinal || "—"}</div>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
              <MotionButton type="button" variant="secondary" onClick={() => setViewingRow(null)}>
                Đóng
              </MotionButton>
              <MotionButton type="button" variant="primary" onClick={() => printYearResult(viewingRow)}>
                <Printer className="h-4 w-4" />
                In kết quả năm
              </MotionButton>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
