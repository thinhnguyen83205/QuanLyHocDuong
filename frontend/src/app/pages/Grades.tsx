import { useState, useEffect, useCallback, useMemo } from "react";
import { motion } from "framer-motion";
import { Search, Download, Filter, TrendingUp, TrendingDown, Minus, Edit, Plus, Upload, Trash2, Trophy } from "lucide-react";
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
  academicYear: string;
  score15min: number | null;
  scoreMid: number | null;
  scoreFinal: number | null;
  average: number | null;
}

interface StudentOption {
  id: number;
  name: string;
  className: string;
}

interface SubjectOption {
  id: number;
  name: string;
}

interface GradeEntry {
  id: number;
  studentId: number;
  studentName: string;
  className: string;
  subjectId: number | null;
  subjectName: string | null;
  academicYear: string;
  scoreType: string;
  category: string;
  scoreValue: number;
  evaluatedAt: string;
  note: string | null;
}

interface BehaviorRow {
  studentId: number;
  studentName: string;
  className: string;
  attitudeAverage: number | null;
  teamworkAverage: number | null;
  problemSolvingAverage: number | null;
  behaviorAverage: number | null;
  ranking: string;
}

interface BehaviorStatsResponse {
  students: BehaviorRow[];
  classStats: Array<{ className: string; studentCount: number; behaviorAverage: number | null }>;
}

interface Achievement {
  id: number;
  studentId: number;
  studentName: string | null;
  title: string;
  type: "ACADEMIC" | "COMPETITION" | "SPORT" | "BEHAVIOR";
  level: "SCHOOL" | "DISTRICT" | "PROVINCE" | "NATIONAL";
  reward: string | null;
  year: number;
  description: string | null;
  organization: string | null;
  issuedDate: string | null;
}

const scoreTypeOptions = [
  { value: "ORAL", label: "Vấn đáp (miệng)" },
  { value: "QUIZ_15M", label: "Kiểm tra 15 phút" },
  { value: "ASSIGNMENT", label: "Bài tập" },
  { value: "DISCUSSION", label: "Thảo luận" },
  { value: "PRESENTATION", label: "Thuyết trình" },
  { value: "MIDTERM", label: "Giữa kỳ" },
  { value: "FINAL", label: "Cuối kỳ" },
  { value: "RESEARCH", label: "Nghiên cứu" },
  { value: "EXPERIMENT", label: "Thực hành / thí nghiệm" },
  { value: "REPORT", label: "Báo cáo" },
  { value: "PRODUCT", label: "Sản phẩm" },
  { value: "FINAL_EXAM", label: "Thi cuối kỳ" },
  { value: "ATTITUDE", label: "Hành vi: Thái độ" },
  { value: "TEAMWORK", label: "Hành vi: Làm việc nhóm" },
  { value: "PROBLEM_SOLVING", label: "Hành vi: Giải quyết vấn đề" },
] as const;

const scoreTypeLabelMap = Object.fromEntries(scoreTypeOptions.map((x) => [x.value, x.label])) as Record<string, string>;

function scoreTypeToVi(value: string) {
  return scoreTypeLabelMap[value] || value;
}

function categoryToVi(value: string) {
  const v = String(value || "").toUpperCase();
  if (v === "ACADEMIC") return "Học tập";
  if (v === "BEHAVIOR") return "Hành vi";
  return value || "—";
}

function isBehaviorType(scoreType: string) {
  return scoreType === "ATTITUDE" || scoreType === "TEAMWORK" || scoreType === "PROBLEM_SOLVING";
}

function makeDefaultAcademicYear() {
  const now = new Date();
  const y = now.getFullYear();
  const start = now.getMonth() >= 8 ? y : y - 1;
  return `${start}-${start + 1}`;
}

const achievementTypeOptions = [
  { value: "ACADEMIC", label: "Học tập" },
  { value: "COMPETITION", label: "Thi đấu/cuộc thi" },
  { value: "SPORT", label: "Thể thao" },
  { value: "BEHAVIOR", label: "Rèn luyện" },
] as const;

const achievementLevelOptions = [
  { value: "SCHOOL", label: "Cấp trường" },
  { value: "DISTRICT", label: "Cấp huyện" },
  { value: "PROVINCE", label: "Cấp tỉnh" },
  { value: "NATIONAL", label: "Cấp quốc gia" },
] as const;

const Grades = () => {
  const role = localStorage.getItem("userRole") || "ADMIN";
  const canManageAchievements = role === "ADMIN" || role === "TEACHER";
  const [grades, setGrades] = useState<Grade[]>([]);
  const [classNames, setClassNames] = useState<string[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [subjectOptions, setSubjectOptions] = useState<SubjectOption[]>([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [academicYear, setAcademicYear] = useState(makeDefaultAcademicYear);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [editRow, setEditRow] = useState<Grade | null>(null);
  const [entries, setEntries] = useState<GradeEntry[]>([]);
  const [behaviorStats, setBehaviorStats] = useState<BehaviorStatsResponse>({ students: [], classStats: [] });
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [editAchievement, setEditAchievement] = useState<Achievement | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [newEntry, setNewEntry] = useState({
    studentId: "",
    subjectId: "",
    scoreType: "ORAL",
    scoreValue: "",
    note: "",
  });
  const [editScores, setEditScores] = useState({
    score15min: "",
    scoreMid: "",
    scoreFinal: "",
  });
  const [achievementForm, setAchievementForm] = useState({
    studentId: "",
    title: "",
    type: "ACADEMIC",
    level: "SCHOOL",
    reward: "",
    year: String(new Date().getFullYear()),
    description: "",
    organization: "",
    issuedDate: "",
  });

  const loadGrades = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Grade[]>("grades", { params: { academicYear } });
      setGrades(Array.isArray(data) ? data : []);
    } catch {
      setGrades([]);
    } finally {
      setLoading(false);
    }
  }, [academicYear]);

  const loadEntries = useCallback(async () => {
    try {
      const { data } = await api.get<GradeEntry[]>("grades/entries", { params: { academicYear } });
      setEntries(Array.isArray(data) ? data : []);
    } catch {
      setEntries([]);
    }
  }, [academicYear]);

  const loadBehaviorStats = useCallback(async () => {
    try {
      const { data } = await api.get<BehaviorStatsResponse>("grades/behavior-stats", {
        params: {
          academicYear,
          className: selectedClass || undefined,
        },
      });
      setBehaviorStats(data || { students: [], classStats: [] });
    } catch {
      setBehaviorStats({ students: [], classStats: [] });
    }
  }, [academicYear, selectedClass]);

  const loadAchievements = useCallback(async () => {
    const reportYear = Number(String(academicYear).split("-")[0]) || new Date().getFullYear();
    try {
      const { data } = await api.get<Achievement[]>("achievements", {
        params: {
          year: reportYear,
          studentId: achievementForm.studentId ? Number(achievementForm.studentId) : undefined,
        },
      });
      setAchievements(Array.isArray(data) ? data : []);
    } catch {
      setAchievements([]);
    }
  }, [academicYear, achievementForm.studentId]);

  useEffect(() => {
    loadGrades();
  }, [loadGrades]);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  useEffect(() => {
    loadBehaviorStats();
  }, [loadBehaviorStats]);

  useEffect(() => {
    loadAchievements();
  }, [loadAchievements]);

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

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.get<StudentOption[]>("students"), api.get<SubjectOption[]>("subjects")])
      .then(([sRes, subRes]) => {
        if (cancelled) return;
        const stu = Array.isArray(sRes.data) ? sRes.data : [];
        const sub = Array.isArray(subRes.data) ? subRes.data : [];
        setStudents(stu);
        setSubjectOptions(sub);
        setNewEntry((prev) => ({
          ...prev,
          studentId: prev.studentId || (stu[0] ? String(stu[0].id) : ""),
          subjectId: prev.subjectId || (sub[0] ? String(sub[0].id) : ""),
        }));
        setAchievementForm((prev) => ({
          ...prev,
          studentId: prev.studentId || (stu[0] ? String(stu[0].id) : ""),
        }));
      })
      .catch(() => {
        if (!cancelled) {
          setStudents([]);
          setSubjectOptions([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const subjects = useMemo(() => {
    const set = new Set(grades.map((g) => g.subject).filter(Boolean));
    return ["Tất cả", ...Array.from(set).sort()];
  }, [grades]);

  const studentsForEntry = useMemo(() => {
    if (!selectedClass) return students;
    return students.filter((s) => s.className === selectedClass);
  }, [students, selectedClass]);

  useEffect(() => {
    if (!studentsForEntry.length) {
      setNewEntry((prev) => ({ ...prev, studentId: "" }));
      return;
    }
    const exists = studentsForEntry.some((s) => String(s.id) === newEntry.studentId);
    if (!exists) {
      setNewEntry((prev) => ({ ...prev, studentId: String(studentsForEntry[0].id) }));
    }
  }, [studentsForEntry, newEntry.studentId]);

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
        academicYear,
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

  const submitSingleEntry = async () => {
    try {
      await api.post("grades/entries", {
        studentId: Number(newEntry.studentId),
        subjectId: isBehaviorType(newEntry.scoreType) ? null : Number(newEntry.subjectId),
        academicYear,
        scoreType: newEntry.scoreType,
        scoreValue: Number(newEntry.scoreValue),
        note: newEntry.note || null,
      });
      setNewEntry((prev) => ({ ...prev, scoreValue: "", note: "" }));
      await Promise.all([loadGrades(), loadEntries(), loadBehaviorStats()]);
    } catch (err) {
      alertApiError(err, "Không thêm được bản ghi điểm.", "Thêm điểm");
    }
  };

  const submitBulk = async () => {
    try {
      const parsed = JSON.parse(bulkText) as unknown;
      if (!Array.isArray(parsed)) {
        alert("JSON bulk phải là mảng các bản ghi điểm.");
        return;
      }
      await api.post("grades/entries/bulk", { entries: parsed });
      setBulkOpen(false);
      setBulkText("");
      await Promise.all([loadGrades(), loadEntries(), loadBehaviorStats()]);
    } catch (err) {
      alertApiError(err, "Nhập hàng loạt thất bại. Kiểm tra JSON payload.", "Nhập hàng loạt");
    }
  };

  const submitAchievement = async () => {
    try {
      await api.post("achievements", {
        studentId: Number(achievementForm.studentId),
        title: achievementForm.title.trim(),
        type: achievementForm.type,
        level: achievementForm.level,
        reward: achievementForm.reward.trim() || null,
        year: Number(achievementForm.year),
        description: achievementForm.description.trim() || null,
        organization: achievementForm.organization.trim() || null,
        issuedDate: achievementForm.issuedDate || null,
      });
      setAchievementForm((prev) => ({
        ...prev,
        title: "",
        reward: "",
        description: "",
        organization: "",
        issuedDate: "",
      }));
      await loadAchievements();
    } catch (err) {
      alertApiError(err, "Không thêm được thành tích cá nhân.", "Thêm thành tích");
    }
  };

  const saveAchievementEdit = async () => {
    if (!editAchievement) return;
    try {
      await api.put(`achievements/${editAchievement.id}`, {
        title: editAchievement.title,
        type: editAchievement.type,
        level: editAchievement.level,
        reward: editAchievement.reward || null,
        year: Number(editAchievement.year),
        description: editAchievement.description || null,
        organization: editAchievement.organization || null,
        issuedDate: editAchievement.issuedDate || null,
      });
      setEditAchievement(null);
      await loadAchievements();
    } catch (err) {
      alertApiError(err, "Không cập nhật được thành tích.", "Sửa thành tích");
    }
  };

  const deleteAchievement = async (id: number) => {
    const ok = window.confirm("Xóa thành tích này?");
    if (!ok) return;
    try {
      await api.delete(`achievements/${id}`);
      await loadAchievements();
    } catch (err) {
      alertApiError(err, "Không xóa được thành tích.", "Xóa thành tích");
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
        <div className="flex items-center gap-2">
          <MotionButton type="button" variant="secondary" onClick={() => setBulkOpen(true)}>
            <Upload className="h-5 w-5" />
            Nhập hàng loạt
          </MotionButton>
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
      </div>

      {canManageAchievements ? (
      <Card hover={false}>
        <div className="mb-3 flex items-center gap-2">
          <Plus className="h-4 w-4 text-primary" />
          <h3 className="font-semibold text-gray-900">Nhập trực tiếp mọi loại điểm</h3>
        </div>
        <div className="grid gap-3 md:grid-cols-4">
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
          >
            {classNames.length === 0 ? (
              <option value="">Chưa có lớp</option>
            ) : (
              classNames.map((cls) => (
                <option key={`entry-${cls}`} value={cls}>
                  Lớp {cls}
                </option>
              ))
            )}
          </select>
          <select
            value={newEntry.studentId}
            onChange={(e) => setNewEntry((p) => ({ ...p, studentId: e.target.value }))}
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
          >
            {studentsForEntry.length === 0 ? (
              <option value="">Không có học sinh trong lớp này</option>
            ) : (
              studentsForEntry.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.className})
                </option>
              ))
            )}
          </select>
          <select
            value={newEntry.scoreType}
            onChange={(e) => setNewEntry((p) => ({ ...p, scoreType: e.target.value }))}
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
          >
            {scoreTypeOptions.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            max={10}
            step={0.1}
            value={newEntry.scoreValue}
            onChange={(e) => setNewEntry((p) => ({ ...p, scoreValue: e.target.value }))}
            placeholder="Điểm (0-10)"
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
          />
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <select
            value={newEntry.subjectId}
            onChange={(e) => setNewEntry((p) => ({ ...p, subjectId: e.target.value }))}
            disabled={isBehaviorType(newEntry.scoreType)}
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25 disabled:bg-gray-100"
          >
            {subjectOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            value={newEntry.note}
            onChange={(e) => setNewEntry((p) => ({ ...p, note: e.target.value }))}
            placeholder="Ghi chú (không bắt buộc)"
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25 md:col-span-2"
          />
        </div>
        <div className="mt-3 flex justify-end">
          <MotionButton
            type="button"
            variant="primary"
            onClick={submitSingleEntry}
            disabled={!newEntry.studentId || !newEntry.scoreValue}
          >
            Lưu bản ghi điểm
          </MotionButton>
        </div>
      </Card>
      ) : null}

      {canManageAchievements ? (
      <Card hover={false}>
        <div className="mb-3 flex items-center gap-2">
          <Trophy className="h-4 w-4 text-primary" />
          <h3 className="font-semibold text-gray-900">Thành tích cá nhân học sinh</h3>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <select
            value={achievementForm.studentId}
            onChange={(e) => setAchievementForm((p) => ({ ...p, studentId: e.target.value }))}
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
          >
            {studentsForEntry.length === 0 ? (
              <option value="">Không có học sinh</option>
            ) : (
              studentsForEntry.map((s) => (
                <option key={`ach-st-${s.id}`} value={s.id}>
                  {s.name} ({s.className})
                </option>
              ))
            )}
          </select>
          <input
            value={achievementForm.title}
            onChange={(e) => setAchievementForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="Tên thành tích (bắt buộc)"
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25 md:col-span-2"
          />
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-5">
          <select
            value={achievementForm.type}
            onChange={(e) => setAchievementForm((p) => ({ ...p, type: e.target.value }))}
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
          >
            {achievementTypeOptions.map((x) => (
              <option key={x.value} value={x.value}>
                {x.label}
              </option>
            ))}
          </select>
          <select
            value={achievementForm.level}
            onChange={(e) => setAchievementForm((p) => ({ ...p, level: e.target.value }))}
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
          >
            {achievementLevelOptions.map((x) => (
              <option key={x.value} value={x.value}>
                {x.label}
              </option>
            ))}
          </select>
          <input
            value={achievementForm.reward}
            onChange={(e) => setAchievementForm((p) => ({ ...p, reward: e.target.value }))}
            placeholder="Giải thưởng"
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
          />
          <input
            type="number"
            value={achievementForm.year}
            onChange={(e) => setAchievementForm((p) => ({ ...p, year: e.target.value }))}
            placeholder="Năm"
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
          />
          <input
            type="date"
            value={achievementForm.issuedDate}
            onChange={(e) => setAchievementForm((p) => ({ ...p, issuedDate: e.target.value }))}
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
          />
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <input
            value={achievementForm.organization}
            onChange={(e) => setAchievementForm((p) => ({ ...p, organization: e.target.value }))}
            placeholder="Đơn vị tổ chức"
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
          />
          <input
            value={achievementForm.description}
            onChange={(e) => setAchievementForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Mô tả thêm"
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
          />
        </div>
        <div className="mt-3 flex justify-end">
          <MotionButton
            type="button"
            variant="primary"
            onClick={submitAchievement}
            disabled={!achievementForm.studentId || !achievementForm.title.trim()}
          >
            Thêm thành tích
          </MotionButton>
        </div>
      </Card>
      ) : null}

      <Card hover={false}>
        <h3 className="mb-3 font-semibold text-gray-900">Danh sách thành tích theo năm</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Học sinh</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Nội dung</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Loại</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Cấp</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Giải</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Năm</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Ngày cấp</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {achievements.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-2">{a.studentName || "—"}</td>
                  <td className="px-4 py-2">{a.title}</td>
                  <td className="px-4 py-2 text-xs">{a.type}</td>
                  <td className="px-4 py-2 text-xs">{a.level}</td>
                  <td className="px-4 py-2">{a.reward || "—"}</td>
                  <td className="px-4 py-2">{a.year}</td>
                  <td className="px-4 py-2">{a.issuedDate || "—"}</td>
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditAchievement({ ...a })}
                        className="rounded-lg p-2 text-gray-600 hover:bg-primary/10 hover:text-primary"
                        title="Sửa thành tích"
                      >
                        <Edit className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAchievement(a.id)}
                        className="rounded-lg p-2 text-gray-600 hover:bg-red-50 hover:text-red-600"
                        title="Xóa thành tích"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {achievements.length === 0 ? <p className="mt-3 text-sm text-gray-500">Chưa có thành tích trong năm đang lọc.</p> : null}
      </Card>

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
          <input
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            placeholder="2025-2026"
            className="rounded-xl border border-gray-200 px-4 py-2.5 font-mono outline-none focus:ring-2 focus:ring-primary/25 md:min-w-[150px]"
          />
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
          Điểm lưu trong PostgreSQL. Nút sửa gọi <code className="bg-gray-100 px-1 rounded">PUT /api/v1/grades</code>{" "}
          (trung bình được backend tính lại).
        </p>
      </Card>

      <Card hover={false}>
        <h3 className="mb-3 font-semibold text-gray-900">Thống kê hành vi theo năm/lớp</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Học sinh</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Lớp</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Thái độ</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Làm việc nhóm</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Giải quyết vấn đề</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">TB hành vi</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Xếp loại</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {behaviorStats.students.map((s) => (
                <tr key={s.studentId}>
                  <td className="px-4 py-2">{s.studentName}</td>
                  <td className="px-4 py-2">{s.className}</td>
                  <td className="px-4 py-2">{s.attitudeAverage ?? "-"}</td>
                  <td className="px-4 py-2">{s.teamworkAverage ?? "-"}</td>
                  <td className="px-4 py-2">{s.problemSolvingAverage ?? "-"}</td>
                  <td className="px-4 py-2">{s.behaviorAverage ?? "-"}</td>
                  <td className="px-4 py-2">{s.ranking}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card hover={false}>
        <h3 className="mb-3 font-semibold text-gray-900">Bản ghi điểm chi tiết gần nhất</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Ngày</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Học sinh</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Môn</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Loại điểm</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Danh mục</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Điểm</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {entries.slice(-25).reverse().map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-2">{e.evaluatedAt}</td>
                  <td className="px-4 py-2">{e.studentName}</td>
                  <td className="px-4 py-2">{e.subjectName || "—"}</td>
                  <td className="px-4 py-2 text-xs">{scoreTypeToVi(e.scoreType)}</td>
                  <td className="px-4 py-2 text-xs">{categoryToVi(e.category)}</td>
                  <td className="px-4 py-2">{e.scoreValue}</td>
                  <td className="px-4 py-2">{e.note || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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

      <Modal isOpen={bulkOpen} onClose={() => setBulkOpen(false)} title="Nhập hàng loạt điểm (JSON)" size="xl">
        <div className="flex flex-col gap-3">
          <p className="text-sm text-gray-600">
            Dán mảng JSON: <code className="rounded bg-gray-100 px-1">[{`{"studentId":1,"subjectId":2,"academicYear":"2025-2026","scoreType":"ORAL","scoreValue":8.5}`}]</code>
          </p>
          <textarea
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            rows={10}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 font-mono text-sm outline-none focus:ring-2 focus:ring-primary/25"
          />
          <div className="flex justify-end gap-3">
            <MotionButton type="button" variant="secondary" onClick={() => setBulkOpen(false)}>
              Hủy
            </MotionButton>
            <MotionButton type="button" variant="primary" onClick={submitBulk}>
              Nhập dữ liệu
            </MotionButton>
          </div>
        </div>
      </Modal>
      <Modal isOpen={editAchievement !== null} onClose={() => setEditAchievement(null)} title="Cập nhật thành tích" size="lg">
        {editAchievement ? (
          <div className="flex flex-col gap-3">
            <input
              value={editAchievement.title}
              onChange={(e) => setEditAchievement((p) => (p ? { ...p, title: e.target.value } : p))}
              className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            />
            <div className="grid gap-3 md:grid-cols-2">
              <select
                value={editAchievement.type}
                onChange={(e) =>
                  setEditAchievement((p) => (p ? { ...p, type: e.target.value as Achievement["type"] } : p))
                }
                className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              >
                {achievementTypeOptions.map((x) => (
                  <option key={`edit-type-${x.value}`} value={x.value}>
                    {x.label}
                  </option>
                ))}
              </select>
              <select
                value={editAchievement.level}
                onChange={(e) =>
                  setEditAchievement((p) => (p ? { ...p, level: e.target.value as Achievement["level"] } : p))
                }
                className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              >
                {achievementLevelOptions.map((x) => (
                  <option key={`edit-level-${x.value}`} value={x.value}>
                    {x.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <input
                value={editAchievement.reward || ""}
                onChange={(e) => setEditAchievement((p) => (p ? { ...p, reward: e.target.value } : p))}
                placeholder="Giải thưởng"
                className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              />
              <input
                type="number"
                value={editAchievement.year}
                onChange={(e) => setEditAchievement((p) => (p ? { ...p, year: Number(e.target.value) } : p))}
                className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              />
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <input
                value={editAchievement.organization || ""}
                onChange={(e) => setEditAchievement((p) => (p ? { ...p, organization: e.target.value } : p))}
                placeholder="Đơn vị tổ chức"
                className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              />
              <input
                type="date"
                value={editAchievement.issuedDate || ""}
                onChange={(e) => setEditAchievement((p) => (p ? { ...p, issuedDate: e.target.value } : p))}
                className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              />
            </div>
            <input
              value={editAchievement.description || ""}
              onChange={(e) => setEditAchievement((p) => (p ? { ...p, description: e.target.value } : p))}
              placeholder="Mô tả thêm"
              className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            />
            <div className="flex justify-end gap-3 pt-2">
              <MotionButton type="button" variant="secondary" onClick={() => setEditAchievement(null)}>
                Hủy
              </MotionButton>
              <MotionButton type="button" variant="primary" onClick={saveAchievementEdit}>
                Lưu
              </MotionButton>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};

export default Grades;
