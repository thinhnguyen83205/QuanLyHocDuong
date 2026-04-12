import { useState, useEffect, useCallback, useMemo } from "react";
import { motion } from "framer-motion";
import { Search, Download, Filter, TrendingUp, TrendingDown, Minus, Edit } from "lucide-react";
import { api } from "../../lib/api";
import { alertApiError } from "../../lib/httpError";
import Modal from "../components/Modal";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";

interface Grade {
  studentId: number;
  subjectId: number;
  studentName: string;
  className: string;
  subject: string;
  score15min: number | null;
  scoreMid: number | null;
  scoreFinal: number | null;
  average: number | null;
}

const Grades = () => {
  const [grades, setGrades] = useState<Grade[]>([]);
  const [classNames, setClassNames] = useState<string[]>([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [editRow, setEditRow] = useState<Grade | null>(null);
  const [editScores, setEditScores] = useState({
    score15min: "",
    scoreMid: "",
    scoreFinal: "",
  });

  const loadGrades = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Grade[]>("grades");
      setGrades(Array.isArray(data) ? data : []);
    } catch {
      setGrades([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGrades();
  }, [loadGrades]);

  useEffect(() => {
    let cancelled = false;
    api
      .get<string[]>("meta/class-names")
      .then(({ data }) => {
        if (cancelled || !Array.isArray(data) || !data.length) return;
        setClassNames(data);
        setSelectedClass((prev) => (prev && data.includes(prev) ? prev : data[0]));
      })
      .catch(() => {
        if (!cancelled) setClassNames([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const subjects = useMemo(() => {
    const set = new Set(grades.map((g) => g.subject).filter(Boolean));
    return ["Tất cả", ...Array.from(set).sort()];
  }, [grades]);

  const filteredGrades = grades.filter((grade) => {
    const matchesClass = !selectedClass || grade.className === selectedClass;
    const matchesSubject = selectedSubject === "all" || grade.subject === selectedSubject;
    const matchesSearch = grade.studentName.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesClass && matchesSubject && matchesSearch;
  });

  const groupedByStudent = filteredGrades.reduce(
    (acc, grade) => {
      if (!acc[grade.studentId]) {
        acc[grade.studentId] = {
          studentName: grade.studentName,
          grades: [],
        };
      }
      acc[grade.studentId].grades.push(grade);
      return acc;
    },
    {} as Record<number, { studentName: string; grades: Grade[] }>
  );

  const calculateOverallAverage = (studentGrades: Grade[]) => {
    const validAverages = studentGrades.filter((g) => g.average !== null).map((g) => g.average!);
    if (validAverages.length === 0) return null;
    return (validAverages.reduce((sum, avg) => sum + avg, 0) / validAverages.length).toFixed(1);
  };

  const getGradeColor = (score: number | null) => {
    if (score === null) return "text-gray-400";
    if (score >= 9.0) return "text-green-600 font-semibold";
    if (score >= 8.0) return "text-blue-600 font-medium";
    if (score >= 6.5) return "text-yellow-600";
    if (score >= 5.0) return "text-orange-600";
    return "text-red-600 font-medium";
  };

  const getPerformanceIcon = (average: number | null) => {
    if (average === null) return <Minus className="w-4 h-4 text-gray-400" />;
    if (average >= 8.0) return <TrendingUp className="w-4 h-4 text-green-600" />;
    if (average >= 6.5) return <Minus className="w-4 h-4 text-yellow-600" />;
    return <TrendingDown className="w-4 h-4 text-red-600" />;
  };

  const classStats = {
    totalStudents: Object.keys(groupedByStudent).length,
    excellent: Object.values(groupedByStudent).filter((s) => {
      const avg = calculateOverallAverage(s.grades);
      return avg !== null && parseFloat(avg) >= 9.0;
    }).length,
    good: Object.values(groupedByStudent).filter((s) => {
      const avg = calculateOverallAverage(s.grades);
      return avg !== null && parseFloat(avg) >= 8.0 && parseFloat(avg) < 9.0;
    }).length,
    average: Object.values(groupedByStudent).filter((s) => {
      const avg = calculateOverallAverage(s.grades);
      return avg !== null && parseFloat(avg) >= 6.5 && parseFloat(avg) < 8.0;
    }).length,
  };

  const openEdit = (g: Grade) => {
    setEditRow(g);
    setEditScores({
      score15min: g.score15min != null ? String(g.score15min) : "",
      scoreMid: g.scoreMid != null ? String(g.scoreMid) : "",
      scoreFinal: g.scoreFinal != null ? String(g.scoreFinal) : "",
    });
  };

  const saveEdit = async () => {
    if (!editRow) return;
    try {
      await api.put("grades", {
        studentId: editRow.studentId,
        subjectId: editRow.subjectId,
        score15min: editScores.score15min === "" ? null : parseFloat(editScores.score15min),
        scoreMid: editScores.scoreMid === "" ? null : parseFloat(editScores.scoreMid),
        scoreFinal: editScores.scoreFinal === "" ? null : parseFloat(editScores.scoreFinal),
      });
      setEditRow(null);
      await loadGrades();
    } catch (err) {
      alertApiError(err, "Không lưu được điểm.", "Lưu điểm");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {loading ? <p className="text-sm text-gray-600">Đang tải điểm từ API…</p> : null}
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">Quản lý điểm số</h2>
          <p className="mt-1 text-gray-600">Đồng bộ với bảng điểm trong cơ sở dữ liệu</p>
        </div>
        <MotionButton
          type="button"
          variant="primary"
          disabled
          className="cursor-not-allowed opacity-60"
          title="Xuất Excel — tính năng sắp có"
        >
          <Download className="h-5 w-5" />
          Xuất báo cáo
        </MotionButton>
      </div>

      <div className="grid gap-6 md:grid-cols-4">
        <Card hover={false}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Tổng số học sinh (bộ lọc)</p>
              <p className="mt-2 text-3xl font-bold text-gray-900">{classStats.totalStudents}</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
              <TrendingUp className="h-6 w-6 text-primary" />
            </div>
          </div>
        </Card>
        <Card hover={false}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Giỏi (≥9.0)</p>
              <p className="mt-2 text-3xl font-bold text-emerald-600">{classStats.excellent}</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100">
              <TrendingUp className="h-6 w-6 text-emerald-600" />
            </div>
          </div>
        </Card>
        <Card hover={false}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Khá (8.0-8.9)</p>
              <p className="mt-2 text-3xl font-bold text-sky-600">{classStats.good}</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-100">
              <TrendingUp className="h-6 w-6 text-sky-600" />
            </div>
          </div>
        </Card>
        <Card hover={false}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Trung bình (6.5-7.9)</p>
              <p className="mt-2 text-3xl font-bold text-amber-600">{classStats.average}</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100">
              <Minus className="h-6 w-6 text-amber-600" />
            </div>
          </div>
        </Card>
      </div>

      <Card hover={false}>
        <div className="flex flex-col gap-6 md:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Tìm kiếm học sinh..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 outline-none focus:ring-2 focus:ring-primary/25"
            />
          </div>
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:ring-2 focus:ring-primary/25 md:min-w-[160px]"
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
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:ring-2 focus:ring-primary/25 md:min-w-[160px]"
          >
            {subjects.map((subject) => (
              <option key={subject} value={subject === "Tất cả" ? "all" : subject}>
                {subject}
              </option>
            ))}
          </select>
        </div>
      </Card>

      <Card hover={false} className="!p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">STT</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">Học sinh</th>
                {selectedSubject === "all" ? (
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">Môn học</th>
                ) : null}
                <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700">Điểm 15 phút</th>
                <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700">Điểm giữa kỳ</th>
                <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700">Điểm cuối kỳ</th>
                <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700">Trung bình</th>
                <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700">Xếp loại</th>
                <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {Object.entries(groupedByStudent).map(([studentId, student], index) => {
                return student.grades.map((grade, gradeIndex) => (
                  <tr key={`${studentId}-${gradeIndex}`} className="transition-colors hover:bg-gray-50/90">
                    {gradeIndex === 0 && (
                      <>
                        <td className="px-6 py-4 text-sm text-gray-600 align-top" rowSpan={student.grades.length}>
                          {index + 1}
                        </td>
                        <td className="px-6 py-4 align-top" rowSpan={student.grades.length}>
                          <div className="flex items-center gap-3">
                            <img
                              src={`https://ui-avatars.com/api/?name=${encodeURIComponent(student.studentName)}&background=4F46E5&color=fff`}
                              alt=""
                              className="h-10 w-10 rounded-full ring-2 ring-gray-100"
                            />
                            <div>
                              <p className="font-medium text-gray-900">{student.studentName}</p>
                              <p className="text-sm text-gray-500">{grade.className}</p>
                            </div>
                          </div>
                        </td>
                      </>
                    )}
                    {selectedSubject === "all" && (
                      <td className="px-6 py-4">
                        <span className="inline-block rounded-full bg-primary/10 px-3 py-1 text-sm text-primary">
                          {grade.subject}
                        </span>
                      </td>
                    )}
                    <td className={`px-6 py-4 text-center text-sm ${getGradeColor(grade.score15min)}`}>
                      {grade.score15min ?? "-"}
                    </td>
                    <td className={`px-6 py-4 text-center text-sm ${getGradeColor(grade.scoreMid)}`}>
                      {grade.scoreMid ?? "-"}
                    </td>
                    <td className={`px-6 py-4 text-center text-sm ${getGradeColor(grade.scoreFinal)}`}>
                      {grade.scoreFinal ?? "-"}
                    </td>
                    <td className={`px-6 py-4 text-center text-sm ${getGradeColor(grade.average)}`}>
                      {grade.average != null ? grade.average.toFixed(1) : "-"}
                    </td>
                    <td className="px-6 py-4 text-center">{getPerformanceIcon(grade.average)}</td>
                    <td className="px-6 py-4 text-center">
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.08 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => openEdit(grade)}
                        className="rounded-lg p-2 text-gray-600 hover:bg-primary/10 hover:text-primary"
                        title="Sửa điểm"
                      >
                        <Edit className="h-4 w-4" />
                      </motion.button>
                    </td>
                  </tr>
                ));
              })}
            </tbody>
          </table>
        </div>

        {Object.keys(groupedByStudent).length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-gray-500">Không có dữ liệu điểm — chạy seed hoặc nhập điểm qua API.</p>
          </div>
        ) : null}
      </Card>

      <Card hover={false} className="flex items-start gap-4">
        <Filter className="mt-0.5 h-5 w-5 shrink-0 text-gray-500" />
        <p className="text-sm text-gray-600">
          Điểm lưu trong PostgreSQL. Nút sửa gọi <code className="bg-gray-100 px-1 rounded">PUT /api/grades</code>{" "}
          (trung bình được backend tính lại).
        </p>
      </Card>

      <Modal isOpen={editRow !== null} onClose={() => setEditRow(null)} title="Cập nhật điểm" size="sm">
        {editRow && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-gray-600">
              {editRow.studentName} — <strong>{editRow.subject}</strong>
            </p>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Điểm 15 phút</label>
              <input
                type="number"
                step="0.1"
                value={editScores.score15min}
                onChange={(e) => setEditScores({ ...editScores, score15min: e.target.value })}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Giữa kỳ</label>
              <input
                type="number"
                step="0.1"
                value={editScores.scoreMid}
                onChange={(e) => setEditScores({ ...editScores, scoreMid: e.target.value })}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Cuối kỳ</label>
              <input
                type="number"
                step="0.1"
                value={editScores.scoreFinal}
                onChange={(e) => setEditScores({ ...editScores, scoreFinal: e.target.value })}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <MotionButton type="button" variant="secondary" onClick={() => setEditRow(null)}>
                Hủy
              </MotionButton>
              <MotionButton type="button" variant="primary" onClick={saveEdit}>
                Lưu
              </MotionButton>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Grades;
