import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { motion } from "framer-motion";
import {
  Search,
  Download,
  Filter,
  TrendingUp,
  TrendingDown,
  Minus,
  Edit,
  Plus,
  Upload,
  Trash2,
  Trophy,
  ClipboardList,
  PenSquare,
  BarChart3,
  Printer,
  GraduationCap,
  BookOpen,
  Lock,
  Unlock,
} from "lucide-react";
import { api } from "../../lib/api";
import { alertApiError } from "../../lib/httpError";
import {
  buildSubjectMatrix,
  mergeYearJourneyRows,
  printTranscript as printTranscriptDocument,
  type TranscriptGradeEntry,
} from "../../lib/transcript";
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
  studentCode?: string;
}

interface SubjectOption {
  id: number;
  name: string;
  /** 10 | 11 | 12 — null/undefined = môn dùng chung mọi khối */
  grade?: number | null;
}

interface SemesterOption {
  id: number;
  name: string;
  year: number;
  status: string;
}

interface GradeLockEntry {
  studentId: number;
  lockedAt: string;
  permanentAt: string | null;
  isPermanent: boolean;
  autoFinalAt: string;
}

interface GradeLockMeta {
  semesterStatus: string;
  finalizeWindowDays: number;
}

interface GradeLockResponse {
  semesterId: number;
  semesterStatus: string;
  finalizeWindowDays: number;
  locks: GradeLockEntry[];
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
  semesterId?: number | null;
  semesterName?: string | null;
  semesterYear?: number | null;
  note: string | null;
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

interface AchievementSnapshot {
  id: number;
  title: string;
  type: string;
  level: string;
  reward: string | null;
  year: number;
  description?: string | null;
  organization?: string | null;
  issuedDate?: string | null;
}

interface YearResultRow {
  id: number;
  studentId: number;
  studentName: string;
  className: string;
  grade: number | null;
  year: number;
  avgYearScore: number;
  classification: string;
  conduct: string | null;
  achievements: AchievementSnapshot[];
  rankInGrade: number;
  rankInSchool: number;
}

interface SemesterResultRow {
  id: number;
  studentId: number;
  studentName: string;
  className: string;
  semesterId: number;
  semesterName: string;
  year: number;
  avgScore: number;
  rankInClass: number | null;
  classification: string;
  conduct: string | null;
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
  const map: Record<string, string> = {
    REGULAR: "Thường xuyên",
    PERIODIC: "Định kỳ",
    PROJECT: "Dự án",
    FINAL_EXAM: "Thi cuối kỳ",
    BEHAVIORAL: "Hành vi",
    // tương thích ngược nếu DB cũ còn dùng tên này:
    ACADEMIC: "Học tập",
    BEHAVIOR: "Hành vi",
  };
  return map[v] || value || "—";
}

function classificationToVi(value: string) {
  const map: Record<string, string> = {
    EXCELLENT: "Giỏi",
    GOOD: "Khá",
    AVERAGE: "Trung bình",
    PASS: "Đạt",
    NEEDS_IMPROVEMENT: "Cần cố gắng",
  };
  return map[value] || value;
}

function classificationBadgeClass(value: string) {
  const v = String(value || "").toUpperCase();
  if (v === "EXCELLENT") return "bg-emerald-100 text-emerald-700";
  if (v === "GOOD") return "bg-sky-100 text-sky-700";
  if (v === "AVERAGE") return "bg-amber-100 text-amber-700";
  if (v === "PASS") return "bg-gray-100 text-gray-700";
  if (v === "NEEDS_IMPROVEMENT") return "bg-rose-100 text-rose-700";
  return "bg-gray-100 text-gray-700";
}

/** Lên lớp / Ở lại — cần ít nhất TB ≥ 5 và xếp loại không phải NEEDS_IMPROVEMENT. */
function passLabel(avg: number | null | undefined, classification: string) {
  const v = avg == null ? null : Number(avg);
  if (v != null && Number.isFinite(v) && v >= 5 && classification !== "NEEDS_IMPROVEMENT") {
    return { label: "Lên lớp", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
  }
  return { label: "Ở lại", cls: "bg-rose-50 text-rose-700 border-rose-200" };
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

/** Loại điểm học tập hay dùng nhất — hiển thị dạng cột trong bảng "theo học sinh". */
const ACADEMIC_GRID_TYPES = [
  { value: "ORAL", short: "Vấn đáp" },
  { value: "QUIZ_15M", short: "15 phút" },
  { value: "ASSIGNMENT", short: "Bài tập" },
  { value: "MIDTERM", short: "Giữa kỳ" },
  { value: "FINAL", short: "Cuối kỳ" },
  { value: "FINAL_EXAM", short: "Thi cuối kỳ" },
] as const;

/** Loại điểm hành vi — không có môn học. */
const BEHAVIOR_GRID_TYPES = [
  { value: "ATTITUDE", label: "Thái độ" },
  { value: "TEAMWORK", label: "Làm việc nhóm" },
  { value: "PROBLEM_SOLVING", label: "GQVĐ" },
] as const;

/** Khóa cell trong matrix điểm theo học sinh. `subjectId = null` nghĩa là cell hành vi. */
function studentCellKey(subjectId: number | null, scoreType: string) {
  return `${subjectId ?? "behavior"}__${scoreType}`;
}

/** Bỏ dấu tiếng Việt + lowercase để tìm kiếm không phân biệt dấu. */
function normalizeVi(input: string) {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

/** Lấy khối 10|11|12 từ tên lớp kiểu «10A1», «12A3» (khớp seed và form lớp thông dụng). */
function parseClassGradeFromName(className: string): number | null {
  const m = /^(10|11|12)(?![0-9])/.exec(String(className || "").trim());
  if (!m) return null;
  return Number(m[1]);
}

const Grades = () => {
  const role = localStorage.getItem("userRole") || "ADMIN";
  const canManageAchievements = role === "ADMIN" || role === "TEACHER";
  const canManageGradeLocks = role === "ADMIN" || role === "BGH";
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
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [editAchievement, setEditAchievement] = useState<Achievement | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [mainTab, setMainTab] = useState<"scores" | "entry" | "achievements" | "stats">("scores");
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null);
  const [studentScores, setStudentScores] = useState<Record<string, { score: string; note: string }>>({});
  const [studentRowNotes, setStudentRowNotes] = useState<Record<number, string>>({});
  const [studentEntryIds, setStudentEntryIds] = useState<Record<string, number>>({});
  const [studentSaving, setStudentSaving] = useState(false);
  const [studentQuery, setStudentQuery] = useState("");
  const [semesterOptions, setSemesterOptions] = useState<SemesterOption[]>([]);
  const [gradeLockSemesterId, setGradeLockSemesterId] = useState("");
  const [lockMaps, setLockMaps] = useState<Record<number, Record<number, GradeLockEntry>>>({});
  const [lockMeta, setLockMeta] = useState<Record<number, GradeLockMeta>>({});
  const [lockBulkSelection, setLockBulkSelection] = useState<Set<number>>(new Set());
  const [locksSaving, setLocksSaving] = useState(false);
  const [statsTab, setStatsTab] = useState<"by-year" | "summary">("by-year");
  const [yearResults, setYearResults] = useState<YearResultRow[]>([]);
  const [semesterResults, setSemesterResults] = useState<SemesterResultRow[]>([]);
  const [statsYearFilter, setStatsYearFilter] = useState<string>("");
  const [statsSemesterFilter, setStatsSemesterFilter] = useState<"YEAR" | "HK1" | "HK2">("YEAR");
  const [statsClassFilter, setStatsClassFilter] = useState<string>("");
  const [statsQuery, setStatsQuery] = useState("");
  const [transcriptStudentId, setTranscriptStudentId] = useState<number | null>(null);
  const [transcriptYearRows, setTranscriptYearRows] = useState<YearResultRow[]>([]);
  const [transcriptSemesterRows, setTranscriptSemesterRows] = useState<SemesterResultRow[]>([]);
  const [transcriptEntries, setTranscriptEntries] = useState<GradeEntry[]>([]);
  const [transcriptLoading, setTranscriptLoading] = useState(false);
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
      await api.get("grades/behavior-stats", {
        params: {
          academicYear,
          className: selectedClass || undefined,
        },
      });
    } catch {
      /* noop */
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

  const loadStatsResults = useCallback(async () => {
    const [yearRes, semesterRes] = await Promise.allSettled([
      api.get<YearResultRow[]>("results/year"),
      api.get<SemesterResultRow[]>("results/semester"),
    ]);
    setYearResults(
      yearRes.status === "fulfilled" && Array.isArray(yearRes.value.data) ? yearRes.value.data : [],
    );
    setSemesterResults(
      semesterRes.status === "fulfilled" && Array.isArray(semesterRes.value.data)
        ? semesterRes.value.data
        : [],
    );
  }, []);

  const openTranscript = useCallback(async (studentId: number) => {
    setTranscriptStudentId(studentId);
    setTranscriptLoading(true);
    try {
      const [yr, sr, er] = await Promise.all([
        api.get<YearResultRow[]>("results/year", { params: { studentId } }),
        api.get<SemesterResultRow[]>("results/semester", { params: { studentId } }),
        api.get<GradeEntry[]>("grades/entries", { params: { studentId } }),
      ]);
      setTranscriptYearRows(Array.isArray(yr.data) ? yr.data : []);
      setTranscriptSemesterRows(Array.isArray(sr.data) ? sr.data : []);
      setTranscriptEntries(Array.isArray(er.data) ? er.data : []);
    } catch {
      setTranscriptYearRows([]);
      setTranscriptSemesterRows([]);
      setTranscriptEntries([]);
    } finally {
      setTranscriptLoading(false);
    }
  }, []);

  const closeTranscript = useCallback(() => {
    setTranscriptStudentId(null);
    setTranscriptYearRows([]);
    setTranscriptSemesterRows([]);
    setTranscriptEntries([]);
  }, []);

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
    if (mainTab === "stats") void loadStatsResults();
  }, [mainTab, loadStatsResults]);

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

  /** Thành tích: chọn học sinh toàn trường — không gắn với lớp đang lọc ở «Nhập điểm». */
  const studentsForAchievements = useMemo(() => {
    return [...students].sort(
      (a, b) =>
        (a.className || "").localeCompare(b.className || "", "vi", { sensitivity: "base" }) ||
        a.name.localeCompare(b.name, "vi", { sensitivity: "base" }),
    );
  }, [students]);

  const activeSemesterForEntry = useMemo(
    () => semesterOptions.find((s) => s.status === "ACTIVE"),
    [semesterOptions],
  );

  /**
   * Tính map "ô (môn|behavior, loại điểm) → entry mới nhất" của 1 HS trong kỳ ACTIVE.
   * Pure helper, không đụng state.
   */
  const computeLatestEntryMap = useCallback(
    (
      sourceEntries: GradeEntry[],
      sid: number,
      semId: number | null,
      ay: string,
    ): Record<string, GradeEntry> => {
      const latest: Record<string, GradeEntry> = {};
      for (const e of sourceEntries) {
        if (e.studentId !== sid) continue;
        if (semId != null && e.semesterId != null) {
          if (e.semesterId !== semId) continue;
        } else if (e.academicYear !== ay) {
          continue;
        }
        const key = studentCellKey(e.subjectId, e.scoreType);
        const prev = latest[key];
        if (!prev) {
          latest[key] = e;
        } else {
          const prevAt = new Date(prev.evaluatedAt).getTime();
          const curAt = new Date(e.evaluatedAt).getTime();
          if (curAt >= prevAt) latest[key] = e;
        }
      }
      return latest;
    },
    [],
  );

  /**
   * Logic prefill thân thiện:
   * - Đổi HS → reset toàn bộ và prefill từ DB (điểm cũ, ghi chú, id).
   * - Cùng HS, `entries` thay đổi (sau khi save / reload) → MERGE: giữ giá trị
   *   user đang gõ, chỉ điền ô trống và cập nhật entryIds (để lần Lưu tiếp theo
   *   update đúng bản DB thay vì tạo bản trùng).
   */
  const lastPrefilledStudentRef = useRef<number | null>(null);

  useEffect(() => {
    if (selectedStudentId == null) {
      setStudentScores({});
      setStudentRowNotes({});
      setStudentEntryIds({});
      lastPrefilledStudentRef.current = null;
      return;
    }
    const targetSemesterId = activeSemesterForEntry?.id ?? null;
    const map = computeLatestEntryMap(entries, selectedStudentId, targetSemesterId, academicYear);

    if (lastPrefilledStudentRef.current !== selectedStudentId) {
      // ĐỔI HS — reset rồi prefill từ DB
      const nextScores: Record<string, { score: string; note: string }> = {};
      const nextRowNotes: Record<number, string> = {};
      const nextEntryIds: Record<string, number> = {};
      for (const [key, e] of Object.entries(map)) {
        nextScores[key] = {
          score: String(e.scoreValue),
          note: e.subjectId == null ? e.note ?? "" : "",
        };
        nextEntryIds[key] = e.id;
        if (e.subjectId != null && e.note && !nextRowNotes[e.subjectId]) {
          nextRowNotes[e.subjectId] = e.note;
        }
      }
      setStudentScores(nextScores);
      setStudentRowNotes(nextRowNotes);
      setStudentEntryIds(nextEntryIds);
      lastPrefilledStudentRef.current = selectedStudentId;
      return;
    }

    // CÙNG HS — chỉ MERGE, không động vào giá trị user đang gõ
    setStudentEntryIds(() => {
      const ids: Record<string, number> = {};
      for (const [k, e] of Object.entries(map)) ids[k] = e.id;
      return ids;
    });
    setStudentScores((prev) => {
      const next = { ...prev };
      for (const [k, e] of Object.entries(map)) {
        const cur = next[k];
        const userTyped = cur && cur.score !== "";
        if (userTyped) continue; // giữ nguyên giá trị user đang gõ
        next[k] = {
          score: String(e.scoreValue),
          note: e.subjectId == null ? e.note ?? "" : "",
        };
      }
      return next;
    });
    setStudentRowNotes((prev) => {
      const next = { ...prev };
      for (const e of Object.values(map)) {
        if (e.subjectId != null && e.note && !next[e.subjectId]) {
          next[e.subjectId] = e.note;
        }
      }
      return next;
    });
  }, [selectedStudentId, entries, activeSemesterForEntry, academicYear, computeLatestEntryMap]);

  useEffect(() => {
    if (selectedStudentId == null) return;
    const stillInClass = studentsForEntry.some((s) => s.id === selectedStudentId);
    if (!stillInClass) setSelectedStudentId(null);
  }, [selectedStudentId, studentsForEntry]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? null,
    [students, selectedStudentId],
  );

  const classNameForSubjectFilter = selectedStudent?.className || selectedClass;
  const subjectsForGradeEntry = useMemo(() => {
    const g = parseClassGradeFromName(classNameForSubjectFilter);
    if (g == null) return subjectOptions;
    return subjectOptions.filter((s) => s.grade == null || s.grade === g);
  }, [subjectOptions, classNameForSubjectFilter]);

  const studentMatches = useMemo(() => {
    const q = normalizeVi(studentQuery.trim());
    if (!q) return studentsForEntry;
    return studentsForEntry.filter((s) => {
      return (
        normalizeVi(s.name).includes(q) ||
        normalizeVi(String(s.studentCode || "")).includes(q)
      );
    });
  }, [studentsForEntry, studentQuery]);

  const lockMapForPanelSemester = useMemo(() => {
    const id = Number(gradeLockSemesterId);
    return Number.isFinite(id) ? lockMaps[id] : undefined;
  }, [gradeLockSemesterId, lockMaps]);

  const lockMetaForPanelSemester = useMemo(() => {
    const id = Number(gradeLockSemesterId);
    return Number.isFinite(id) ? lockMeta[id] : undefined;
  }, [gradeLockSemesterId, lockMeta]);

  const panelSemesterIsActive = lockMetaForPanelSemester?.semesterStatus === "ACTIVE";

  const entryScoresLocked = useMemo(() => {
    if (selectedStudentId == null || !activeSemesterForEntry) return false;
    return Boolean(lockMaps[activeSemesterForEntry.id]?.[selectedStudentId]);
  }, [selectedStudentId, activeSemesterForEntry, lockMaps]);

  const entryScoresPermanentlyLocked = useMemo(() => {
    if (selectedStudentId == null || !activeSemesterForEntry) return false;
    return Boolean(lockMaps[activeSemesterForEntry.id]?.[selectedStudentId]?.isPermanent);
  }, [selectedStudentId, activeSemesterForEntry, lockMaps]);

  useEffect(() => {
    setStudentQuery("");
  }, [selectedStudentId, selectedClass]);

  useEffect(() => {
    let cancelled = false;
    api
      .get<SemesterOption[]>("semester")
      .then(({ data }) => {
        if (cancelled) return;
        const rows = Array.isArray(data) ? data : [];
        setSemesterOptions(rows);
        const active = rows.find((s) => s.status === "ACTIVE");
        const pick = active ?? rows[0];
        if (pick) setGradeLockSemesterId(String(pick.id));
      })
      .catch(() => {
        if (!cancelled) setSemesterOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchSemesterLocks = useCallback(async (semId: number) => {
    if (!Number.isFinite(semId)) return;
    try {
      const { data } = await api.get<GradeLockResponse>("grades/locks", {
        params: { semesterId: semId },
      });
      const locks = Array.isArray(data?.locks) ? data.locks : [];
      const map: Record<number, GradeLockEntry> = {};
      for (const l of locks) map[l.studentId] = l;
      setLockMaps((prev) => ({ ...prev, [semId]: map }));
      setLockMeta((prev) => ({
        ...prev,
        [semId]: {
          semesterStatus: data?.semesterStatus || "",
          finalizeWindowDays: data?.finalizeWindowDays || 7,
        },
      }));
    } catch {
      setLockMaps((prev) => ({ ...prev, [semId]: {} }));
    }
  }, []);

  useEffect(() => {
    if (!gradeLockSemesterId) return;
    void fetchSemesterLocks(Number(gradeLockSemesterId));
  }, [gradeLockSemesterId, fetchSemesterLocks]);

  useEffect(() => {
    const active = semesterOptions.find((s) => s.status === "ACTIVE");
    if (!active) return;
    void fetchSemesterLocks(active.id);
  }, [semesterOptions, fetchSemesterLocks]);

  useEffect(() => {
    setLockBulkSelection(new Set());
  }, [gradeLockSemesterId, selectedClass]);

  /** Tập studentId hiện vẫn còn trong hệ thống — dùng để đoán tình trạng "đã tốt nghiệp". */
  const activeStudentIds = useMemo(() => new Set(students.map((s) => s.id)), [students]);

  /** Học sinh đã tốt nghiệp: không còn trong danh sách hiện tại HOẶC lớp 12 và đã có kết quả năm cuối cấp. */
  const isGraduated = useCallback(
    (row: { studentId: number; className: string }) => {
      if (!activeStudentIds.has(row.studentId)) return true;
      const cls = String(row.className || "");
      return /^\s*12\b/.test(cls);
    },
    [activeStudentIds],
  );

  const statsYearOptions = useMemo(() => {
    const set = new Set<number>();
    yearResults.forEach((r) => set.add(r.year));
    semesterResults.forEach((r) => set.add(r.year));
    return Array.from(set).sort((a, b) => b - a);
  }, [yearResults, semesterResults]);

  const filteredYearStats = useMemo(() => {
    const q = normalizeVi(statsQuery.trim());
    return yearResults.filter((r) => {
      if (statsYearFilter && String(r.year) !== statsYearFilter) return false;
      if (statsClassFilter && r.className !== statsClassFilter) return false;
      if (q && !(normalizeVi(r.studentName).includes(q) || normalizeVi(r.className).includes(q))) {
        return false;
      }
      return true;
    });
  }, [yearResults, statsYearFilter, statsClassFilter, statsQuery]);

  const filteredSemesterStats = useMemo(() => {
    const q = normalizeVi(statsQuery.trim());
    return semesterResults.filter((r) => {
      if (statsSemesterFilter !== "YEAR" && r.semesterName !== statsSemesterFilter) return false;
      if (statsYearFilter && String(r.year) !== statsYearFilter) return false;
      if (statsClassFilter && r.className !== statsClassFilter) return false;
      if (q && !(normalizeVi(r.studentName).includes(q) || normalizeVi(r.className).includes(q))) {
        return false;
      }
      return true;
    });
  }, [semesterResults, statsSemesterFilter, statsYearFilter, statsClassFilter, statsQuery]);

  const transcriptStudent = useMemo(() => {
    if (transcriptStudentId == null) return null;
    const fromActive = students.find((s) => s.id === transcriptStudentId);
    if (fromActive) {
      return {
        id: fromActive.id,
        name: fromActive.name,
        className: fromActive.className,
        studentCode: fromActive.studentCode,
      };
    }
    const fromYear = transcriptYearRows[0];
    if (fromYear) {
      return {
        id: fromYear.studentId,
        name: fromYear.studentName,
        className: fromYear.className,
        studentCode: undefined as string | undefined,
      };
    }
    return null;
  }, [transcriptStudentId, students, transcriptYearRows]);

  /** Mảng môn × HK1/HK2/Cả năm dùng cho bảng học bạ. */
  const transcriptSubjectMatrix = useMemo(
    () => buildSubjectMatrix(transcriptEntries as unknown as TranscriptGradeEntry[]),
    [transcriptEntries],
  );

  /** Bản ghi tổng kết năm chỉ có sau khi khóa đủ HK I + HK II; bổ sung dòng tạm tính từ học kỳ. */
  const transcriptMergedYearRows = useMemo(
    () =>
      mergeYearJourneyRows(
        transcriptYearRows.map((r) => ({
          year: r.year,
          className: r.className,
          avgYearScore: r.avgYearScore,
          classification: r.classification,
          conduct: r.conduct,
          rankInGrade: r.rankInGrade,
          rankInSchool: r.rankInSchool,
          achievements: r.achievements,
        })),
        transcriptSemesterRows.map((s) => ({
          id: s.id,
          year: s.year,
          semesterName: s.semesterName,
          className: s.className,
          avgScore: s.avgScore,
          classification: s.classification,
          conduct: s.conduct,
        })),
      ),
    [transcriptYearRows, transcriptSemesterRows],
  );

  const printTranscript = useCallback(() => {
    if (!transcriptStudent) return;
    printTranscriptDocument({
      student: {
        id: transcriptStudent.id,
        name: transcriptStudent.name,
        studentCode: transcriptStudent.studentCode,
        className: transcriptStudent.className,
        isActive: activeStudentIds.has(transcriptStudent.id),
      },
      yearRows: transcriptMergedYearRows,
      subjectMatrix: transcriptSubjectMatrix,
    });
  }, [transcriptStudent, transcriptMergedYearRows, transcriptSubjectMatrix, activeStudentIds]);

  const handleStudentCellChange = useCallback((key: string, value: string) => {
    setStudentScores((prev) => ({
      ...prev,
      [key]: { score: value, note: prev[key]?.note ?? "" },
    }));
  }, []);

  const handleStudentCellNote = useCallback((key: string, value: string) => {
    setStudentScores((prev) => ({
      ...prev,
      [key]: { score: prev[key]?.score ?? "", note: value },
    }));
  }, []);

  const handleStudentRowNote = useCallback((subjectId: number, value: string) => {
    setStudentRowNotes((prev) => ({ ...prev, [subjectId]: value }));
  }, []);

  const filledStudentCells = useMemo(
    () => Object.values(studentScores).filter((c) => c.score !== "").length,
    [studentScores],
  );

  const refreshSemesterLocks = useCallback(async () => {
    const targets = new Set<number>();
    const active = semesterOptions.find((s) => s.status === "ACTIVE");
    if (active) targets.add(active.id);
    const mg = Number(gradeLockSemesterId);
    if (Number.isFinite(mg)) targets.add(mg);
    await Promise.all([...targets].map((id) => fetchSemesterLocks(id)));
  }, [semesterOptions, gradeLockSemesterId, fetchSemesterLocks]);

  const handleGradeLocksToggleStudent = (studentId: number) => {
    setLockBulkSelection((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const handleGradeLocksApply = async (mode: "lock" | "unlock") => {
    const semId = Number(gradeLockSemesterId);
    if (!Number.isFinite(semId)) {
      alert("Chọn học kỳ.");
      return;
    }
    const ids = [...lockBulkSelection].filter((id) => studentMatches.some((s) => s.id === id));
    if (!ids.length) {
      alert("Chọn ít nhất một học sinh trong danh sách hiện tại.");
      return;
    }
    setLocksSaving(true);
    try {
      if (mode === "lock") {
        await api.post("grades/locks", { semesterId: semId, studentIds: ids });
      } else {
        await api.delete("grades/locks", { data: { semesterId: semId, studentIds: ids } });
      }
      await refreshSemesterLocks();
      setLockBulkSelection(new Set());
    } catch (err) {
      alertApiError(err, mode === "lock" ? "Khóa điểm thất bại." : "Mở khóa điểm thất bại.", "Điểm số");
    } finally {
      setLocksSaving(false);
    }
  };

  const submitStudentScores = async () => {
    if (selectedStudentId == null) return;
    if (!activeSemesterForEntry) {
      alert("Chưa có học kỳ ACTIVE để nhập điểm.");
      return;
    }

    if (entryScoresLocked) {
      alert("Điểm của học sinh đã bị khóa cho học kỳ đang nhập điểm.");
      return;
    }

    const invalidLabels: string[] = [];
    const entriesPayload: Array<{
      id?: number;
      studentId: number;
      subjectId: number | null;
      semesterId: number;
      academicYear: string;
      scoreType: string;
      scoreValue: number;
      note: string | null;
    }> = [];

    const allowedAcademicSubjectIds = new Set(subjectsForGradeEntry.map((s) => s.id));

    for (const [key, cell] of Object.entries(studentScores)) {
      if (!cell || cell.score === "") continue;
      const v = Number(cell.score);
      const [subjPart, scoreType] = key.split("__");
      const subjectId = subjPart === "behavior" ? null : Number(subjPart);
      if (subjectId != null && !allowedAcademicSubjectIds.has(subjectId)) continue;
      const subjectName =
        subjectId == null
          ? "Hành vi"
          : subjectOptions.find((s) => s.id === subjectId)?.name ?? `#${subjectId}`;
      const typeLabel = scoreTypeLabelMap[scoreType] || scoreType;

      if (Number.isNaN(v) || v < 0 || v > 10) {
        invalidLabels.push(`${subjectName} – ${typeLabel}`);
        continue;
      }

      // Behavior dùng note riêng từng cell. Học tập dùng note chung của môn (studentRowNotes).
      const note =
        subjectId == null
          ? cell.note?.trim() || null
          : studentRowNotes[subjectId]?.trim() || null;

      const existingId = studentEntryIds[key];
      entriesPayload.push({
        ...(existingId ? { id: existingId } : {}),
        studentId: selectedStudentId,
        subjectId,
        semesterId: activeSemesterForEntry.id,
        academicYear,
        scoreType,
        scoreValue: v,
        note,
      });
    }

    if (invalidLabels.length) {
      alert(`Điểm phải trong khoảng 0-10. Kiểm tra lại: ${invalidLabels.join(", ")}`);
      return;
    }
    if (entriesPayload.length === 0) {
      alert("Chưa nhập điểm nào.");
      return;
    }

    setStudentSaving(true);
    try {
      const { data } = await api.post<{
        successCount?: number;
        createdCount?: number;
        updatedCount?: number;
        failedCount?: number;
        errors?: Array<{ index: number; error: string }>;
      }>("grades/entries/bulk", { entries: entriesPayload });
      // Reload entries để pre-fill lại theo state mới (id mới cho các bản vừa create).
      await Promise.all([loadGrades(), loadEntries(), loadBehaviorStats()]);
      const created = Number(data?.createdCount ?? 0);
      const updated = Number(data?.updatedCount ?? 0);
      const failed = Number(data?.failedCount ?? 0);
      if (failed > 0) {
        alert(
          `Đã lưu: ${created} bản mới, ${updated} bản cập nhật. Có ${failed} dòng lỗi:\n` +
            (data?.errors || []).map((e) => `• #${e.index + 1}: ${e.error}`).join("\n"),
        );
      }
    } catch (err) {
      alertApiError(err, "Lưu điểm theo học sinh thất bại.", "Nhập điểm");
    } finally {
      setStudentSaving(false);
    }
  };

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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">Quản lý điểm số</h2>
          <p className="mt-1 text-gray-600">Đồng bộ với bảng điểm trong cơ sở dữ liệu</p>
        </div>
        <div className="flex items-center gap-2">
          {mainTab === "entry" && canManageAchievements ? (
            <MotionButton type="button" variant="secondary" onClick={() => setBulkOpen(true)}>
              <Upload className="h-5 w-5" />
              Nhập JSON
            </MotionButton>
          ) : null}
          {mainTab === "scores" ? (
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
          ) : null}
        </div>
      </div>

      {/* Top-level tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200">
        {[
          { id: "scores", label: "Bảng điểm", Icon: ClipboardList },
          ...(canManageAchievements ? [{ id: "entry", label: "Nhập điểm", Icon: PenSquare }] : []),
          { id: "achievements", label: "Thành tích", Icon: Trophy },
          { id: "stats", label: "Thống kê & Lịch sử", Icon: BarChart3 },
        ].map(({ id, label, Icon }) => {
          const active = mainTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setMainTab(id as typeof mainTab)}
              className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                active
                  ? "border-primary text-primary"
                  : "border-transparent text-gray-600 hover:border-gray-300 hover:text-gray-900"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          );
        })}
      </div>

      {mainTab === "entry" && canManageAchievements ? (
      <>
      {canManageGradeLocks ? (
        <Card hover={false}>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <Lock className="h-4 w-4 text-amber-600" />
                <h3 className="font-semibold text-gray-900">Khóa điểm theo học sinh</h3>
              </div>
              <p className="max-w-2xl text-sm text-gray-500">
                Chỉ khóa/mở khóa được trên học kỳ <strong>ACTIVE</strong>. Sau{" "}
                <strong>{lockMetaForPanelSemester?.finalizeWindowDays ?? 7} ngày</strong> kể từ lúc khóa, hệ thống tự
                <strong> chốt vĩnh viễn</strong> — không thể mở khóa, điểm được lưu vào báo cáo học kỳ/năm học.
              </p>
              {activeSemesterForEntry ? (
                <p className="mt-2 text-xs text-gray-600">
                  Học kỳ đang mở nhập điểm:{" "}
                  <strong>
                    {activeSemesterForEntry.name} {activeSemesterForEntry.year}-{activeSemesterForEntry.year + 1}
                  </strong>
                </p>
              ) : (
                <p className="mt-2 text-xs text-amber-700">Hiện không có học kỳ ACTIVE — không thể nhập điểm.</p>
              )}
              {!panelSemesterIsActive && lockMetaForPanelSemester ? (
                <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Học kỳ đã chọn đang ở trạng thái <strong>{lockMetaForPanelSemester.semesterStatus}</strong> — chỉ xem
                  được danh sách khóa, không thể khóa hay mở khóa thêm.
                </p>
              ) : null}
            </div>
            <div className="flex w-full flex-col gap-2 sm:max-w-md">
              <label className="text-xs font-medium text-gray-600">Học kỳ áp dụng khóa/mở</label>
              <select
                value={gradeLockSemesterId}
                onChange={(e) => setGradeLockSemesterId(e.target.value)}
                className="rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/25"
              >
                {semesterOptions.length === 0 ? (
                  <option value="">Đang tải học kỳ…</option>
                ) : (
                  semesterOptions.map((s) => (
                    <option key={`lock-sem-${s.id}`} value={String(s.id)}>
                      {s.name} {s.year}-{s.year + 1} ({s.status})
                    </option>
                  ))
                )}
              </select>
              <div className="flex flex-wrap gap-2">
                <MotionButton
                  type="button"
                  variant="secondary"
                  disabled={locksSaving || studentMatches.length === 0}
                  onClick={() => setLockBulkSelection(new Set(studentMatches.map((s) => s.id)))}
                >
                  Chọn tất cả ({studentMatches.length})
                </MotionButton>
                <MotionButton
                  type="button"
                  variant="ghost"
                  disabled={locksSaving}
                  onClick={() => setLockBulkSelection(new Set())}
                >
                  Bỏ chọn
                </MotionButton>
              </div>
              <div className="flex flex-wrap gap-2">
                <MotionButton
                  type="button"
                  variant="primary"
                  disabled={locksSaving || lockBulkSelection.size === 0 || !panelSemesterIsActive}
                  onClick={() => void handleGradeLocksApply("lock")}
                >
                  <Lock className="h-4 w-4" />
                  Khóa đã chọn
                </MotionButton>
                <MotionButton
                  type="button"
                  variant="secondary"
                  disabled={locksSaving || lockBulkSelection.size === 0 || !panelSemesterIsActive}
                  onClick={() => void handleGradeLocksApply("unlock")}
                >
                  <Unlock className="h-4 w-4" />
                  Mở khóa đã chọn
                </MotionButton>
              </div>
              <p className="text-xs text-gray-500">
                Đã khóa trong học kỳ này:{" "}
                <span className="font-semibold text-gray-800">
                  {lockMapForPanelSemester ? Object.keys(lockMapForPanelSemester).length : 0}
                </span>{" "}
                học sinh — trong đó{" "}
                <span className="font-semibold text-amber-800">
                  {lockMapForPanelSemester
                    ? Object.values(lockMapForPanelSemester).filter((l) => l.isPermanent).length
                    : 0}
                </span>{" "}
                đã chốt vĩnh viễn.
              </p>
            </div>
          </div>
        </Card>
      ) : null}

      <Card hover={false}>
        <div className="mb-3 flex items-center gap-2">
          <Plus className="h-4 w-4 text-primary" />
          <h3 className="font-semibold text-gray-900">Nhập điểm theo học sinh</h3>
        </div>
        <p className="mb-4 text-sm text-gray-500">
          Lọc theo lớp, chọn học sinh — bảng điểm theo môn × loại điểm sẽ hiện ra để nhập đồng loạt cùng ghi chú cho từng môn.
        </p>

        <div className="grid gap-3 md:grid-cols-1">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Lớp</label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25 md:max-w-xs"
            >
              {classNames.length === 0 ? (
                <option value="">Chưa có lớp</option>
              ) : (
                classNames.map((cls) => (
                  <option key={`bystu-${cls}`} value={cls}>
                    Lớp {cls}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {selectedStudent ? null : (
          <div className="mt-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-gray-600">
                Học sinh trong lớp {selectedClass || "—"} ({studentsForEntry.length})
              </p>
              {studentMatches.length !== studentsForEntry.length ? (
                <p className="text-xs text-gray-500">
                  Khớp <span className="font-semibold text-gray-900">{studentMatches.length}</span>
                </p>
              ) : null}
            </div>

            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
                placeholder="Tìm theo tên hoặc mã học sinh…"
                className="w-full rounded-xl border border-gray-200 py-2 pl-9 pr-9 text-sm outline-none focus:ring-2 focus:ring-primary/25"
              />
              {studentQuery ? (
                <button
                  type="button"
                  onClick={() => setStudentQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                  title="Xóa tìm kiếm"
                  aria-label="Xóa tìm kiếm"
                >
                  ×
                </button>
              ) : null}
            </div>

            {studentsForEntry.length === 0 ? (
              <p className="rounded-xl border border-dashed border-gray-300 px-4 py-6 text-center text-sm text-gray-500">
                Chưa có học sinh trong lớp này.
              </p>
            ) : studentMatches.length === 0 ? (
              <p className="rounded-xl border border-dashed border-gray-300 px-4 py-6 text-center text-sm text-gray-500">
                Không tìm thấy học sinh khớp “{studentQuery}”.
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto rounded-xl border border-gray-100 p-2">
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {studentMatches.map((s) => {
                    const activeLock = activeSemesterForEntry
                      ? lockMaps[activeSemesterForEntry.id]?.[s.id]
                      : undefined;
                    const panelLock = lockMapForPanelSemester?.[s.id];
                    const lockedForActiveSem = Boolean(activeLock);
                    const lockedInPanelSem = Boolean(panelLock);
                    const isPermanent = Boolean(activeLock?.isPermanent);
                    let countdownText: string | null = null;
                    if (activeLock && !activeLock.isPermanent) {
                      const ms = new Date(activeLock.autoFinalAt).getTime() - Date.now();
                      const days = Math.max(0, Math.ceil(ms / 86_400_000));
                      countdownText = days <= 1 ? "Tự chốt vĩnh viễn trong hôm nay" : `Tự chốt vĩnh viễn sau ${days} ngày`;
                    }
                    const cardBorder = isPermanent
                      ? "border-rose-300 bg-rose-50/60"
                      : lockedForActiveSem
                        ? "border-amber-300 bg-amber-50/50"
                        : "border-gray-200";
                    return (
                      <div
                        key={`stu-pick-${s.id}`}
                        className={`flex min-h-[72px] items-stretch gap-1 rounded-xl border bg-white transition ${cardBorder}`}
                      >
                        {canManageGradeLocks ? (
                          <label className="flex shrink-0 cursor-pointer items-center px-2">
                            <input
                              type="checkbox"
                              className="rounded border-gray-300 text-primary focus:ring-primary/40"
                              checked={lockBulkSelection.has(s.id)}
                              onChange={(e) => {
                                e.stopPropagation();
                                handleGradeLocksToggleStudent(s.id);
                              }}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`Chọn ${s.name}`}
                            />
                          </label>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setSelectedStudentId(s.id)}
                          className="min-w-0 flex-1 px-2 py-2 text-left transition hover:bg-primary/5"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-sm font-medium text-gray-900">{s.name}</p>
                            {isPermanent ? (
                              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-800">
                                <Lock className="h-3 w-3" />
                                Khóa vĩnh viễn
                              </span>
                            ) : lockedForActiveSem ? (
                              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                                <Lock className="h-3 w-3" />
                                Khóa nhập
                              </span>
                            ) : null}
                            {canManageGradeLocks && lockedInPanelSem && !lockedForActiveSem ? (
                              <span className="inline-flex shrink-0 rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-700">
                                {panelLock?.isPermanent ? "Khóa vĩnh viễn (kỳ khác)" : "Khóa (kỳ khác)"}
                              </span>
                            ) : null}
                          </div>
                          <p className="truncate text-xs text-gray-500">
                            {s.studentCode || `#${s.id}`} · Lớp {s.className}
                          </p>
                          {countdownText ? (
                            <p className="mt-0.5 truncate text-[11px] font-medium text-amber-700">{countdownText}</p>
                          ) : null}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {selectedStudent ? (
          <div className="mt-5 space-y-5">
            {entryScoresLocked ? (
              entryScoresPermanentlyLocked ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-950">
                  <strong>Đã khóa vĩnh viễn</strong> điểm của học sinh này trong học kỳ ACTIVE — không thể nhập/sửa và{" "}
                  <strong>không thể mở khóa</strong>. Điểm đã được lưu vĩnh viễn vào báo cáo học kỳ/năm.
                </div>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                  <strong>Điểm đang khóa</strong> cho học sinh này trong học kỳ ACTIVE. Chỉ Admin/BGH mở khóa được ở ô
                  «Khóa điểm» phía trên — sau 7 ngày kể từ lúc khóa sẽ tự chuyển sang vĩnh viễn.
                </div>
              )
            ) : null}
            <div className="flex items-center gap-3 rounded-xl bg-primary/5 px-4 py-3">
              <img
                src={`https://ui-avatars.com/api/?name=${encodeURIComponent(selectedStudent.name)}&background=4F46E5&color=fff`}
                alt=""
                className="h-10 w-10 rounded-full ring-2 ring-white"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-gray-900">{selectedStudent.name}</p>
                <p className="text-xs text-gray-500">
                  Mã: {selectedStudent.studentCode || `#${selectedStudent.id}`} · Lớp {selectedStudent.className}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudentId(null)}
                className="text-xs font-medium text-gray-500 hover:text-primary"
              >
                Đổi học sinh
              </button>
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-gray-900">Điểm học tập</h4>
                {Object.keys(studentEntryIds).length > 0 ? (
                  <span className="rounded-full bg-emerald-50 px-3 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
                    Đã có {Object.keys(studentEntryIds).length} điểm trong DB — sửa giá trị rồi Lưu để cập nhật (không tạo bản trùng).
                  </span>
                ) : null}
              </div>
              <p className="mb-2 text-xs text-gray-500">
                Ghi chú trên mỗi dòng sẽ được áp dụng cho mọi loại điểm đã nhập của môn đó. Ô viền xanh = đã có điểm — sẽ được{" "}
                <strong>cập nhật</strong> đúng bản ghi cũ thay vì tạo mới. Chỉ liệt kê môn thuộc khối của lớp học sinh và môn
                dùng chung mọi khối (cấu hình ở «Môn học»).
              </p>
              <div className="overflow-x-auto rounded-xl border border-gray-200">
                <table className="w-full min-w-[860px] border-collapse text-left">
                  <thead className="border-b border-gray-200 bg-gray-50">
                    <tr>
                      <th className="sticky left-0 z-10 bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-700">
                        Môn học
                      </th>
                      {ACADEMIC_GRID_TYPES.map((t) => (
                        <th
                          key={`hd-${t.value}`}
                          className="px-2 py-2 text-center text-xs font-semibold text-gray-700"
                        >
                          {t.short}
                        </th>
                      ))}
                      <th className="px-2 py-2 text-left text-xs font-semibold text-gray-700">
                        Ghi chú
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {subjectOptions.length === 0 ? (
                      <tr>
                        <td colSpan={ACADEMIC_GRID_TYPES.length + 2} className="px-3 py-6 text-center text-sm text-gray-500">
                          Chưa có môn học.
                        </td>
                      </tr>
                    ) : subjectsForGradeEntry.length === 0 ? (
                      <tr>
                        <td colSpan={ACADEMIC_GRID_TYPES.length + 2} className="px-3 py-6 text-center text-sm text-gray-500">
                          Không có môn học phù hợp khối của lớp này — kiểm tra trường «Khối» của từng môn trong «Môn học».
                        </td>
                      </tr>
                    ) : (
                      subjectsForGradeEntry.map((subj) => {
                        const rowHasScore = ACADEMIC_GRID_TYPES.some(
                          (t) => (studentScores[studentCellKey(subj.id, t.value)]?.score ?? "") !== "",
                        );
                        const rowNote = studentRowNotes[subj.id] ?? "";
                        return (
                          <tr key={`row-subj-${subj.id}`} className="hover:bg-gray-50/70">
                            <td className="sticky left-0 z-10 bg-white px-3 py-2 text-sm font-medium text-gray-900">
                              {subj.name}
                            </td>
                            {ACADEMIC_GRID_TYPES.map((t) => {
                              const key = studentCellKey(subj.id, t.value);
                              const cell = studentScores[key];
                              const score = cell?.score ?? "";
                              const v = score === "" ? null : Number(score);
                              const invalid = v != null && (Number.isNaN(v) || v < 0 || v > 10);
                              const hasExisting = Boolean(studentEntryIds[key]);
                              return (
                                <td key={key} className="px-1 py-1">
                                  <div className="relative">
                                    <input
                                      type="number"
                                      min={0}
                                      max={10}
                                      step={0.1}
                                      value={score}
                                      onChange={(e) => handleStudentCellChange(key, e.target.value)}
                                      placeholder="—"
                                      disabled={entryScoresLocked}
                                      title={hasExisting ? "Đã có điểm trong DB — sửa rồi Lưu để cập nhật" : ""}
                                      className={`w-full min-w-[70px] rounded-lg border px-2 py-1.5 text-center text-sm font-medium outline-none focus:ring-2 focus:ring-primary/25 ${
                                        invalid
                                          ? "border-red-300 bg-red-50 text-red-700"
                                          : hasExisting
                                            ? "border-emerald-300 bg-emerald-50/60"
                                            : score !== ""
                                              ? "border-primary/30 bg-primary/5"
                                              : "border-gray-200"
                                      }`}
                                    />
                                    {hasExisting ? (
                                      <span
                                        className="pointer-events-none absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[9px] font-semibold text-white"
                                        title="Đã có trong DB"
                                      >
                                        ✓
                                      </span>
                                    ) : null}
                                  </div>
                                </td>
                              );
                            })}
                            <td className="px-2 py-1">
                              <input
                                value={rowNote}
                                onChange={(e) => handleStudentRowNote(subj.id, e.target.value)}
                                placeholder={rowHasScore ? "Ghi chú cho môn này…" : "—"}
                                disabled={entryScoresLocked || !rowHasScore}
                                className="w-full min-w-[180px] rounded-lg border border-gray-200 px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary/25 disabled:bg-gray-50 disabled:text-gray-400"
                              />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-sm font-semibold text-gray-900">Điểm hành vi</h4>
              <div className="grid gap-3 md:grid-cols-3">
                {BEHAVIOR_GRID_TYPES.map((t) => {
                  const key = studentCellKey(null, t.value);
                  const cell = studentScores[key];
                  const score = cell?.score ?? "";
                  const note = cell?.note ?? "";
                  const v = score === "" ? null : Number(score);
                  const invalid = v != null && (Number.isNaN(v) || v < 0 || v > 10);
                  const hasExisting = Boolean(studentEntryIds[key]);
                  return (
                    <div
                      key={key}
                      className={`rounded-xl border p-3 ${hasExisting ? "border-emerald-300 bg-emerald-50/40" : "border-gray-200"}`}
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <label className="block text-xs font-medium text-gray-600">{t.label}</label>
                        {hasExisting ? (
                          <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                            Đã lưu — đang sửa
                          </span>
                        ) : null}
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        step={0.1}
                        value={score}
                        onChange={(e) => handleStudentCellChange(key, e.target.value)}
                        placeholder="0–10"
                        disabled={entryScoresLocked}
                        title={hasExisting ? "Đã có điểm trong DB — sửa rồi Lưu để cập nhật" : ""}
                        className={`w-full rounded-lg border px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25 ${
                          invalid ? "border-red-300 bg-red-50 text-red-700" : "border-gray-200"
                        }`}
                      />
                      <input
                        value={note}
                        onChange={(e) => handleStudentCellNote(key, e.target.value)}
                        placeholder="Ghi chú (không bắt buộc)"
                        disabled={entryScoresLocked || score === ""}
                        className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/25 disabled:bg-gray-50 disabled:text-gray-400"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
              <p className="text-sm text-gray-500">
                Đã nhập <span className="font-semibold text-gray-900">{filledStudentCells}</span> ô điểm
                {(() => {
                  let upd = 0;
                  let neu = 0;
                  for (const [key, cell] of Object.entries(studentScores)) {
                    if (!cell || cell.score === "") continue;
                    if (studentEntryIds[key]) upd += 1;
                    else neu += 1;
                  }
                  if (filledStudentCells === 0) return null;
                  return (
                    <span className="ml-1 text-xs text-gray-400">
                      ({neu} mới · {upd} cập nhật)
                    </span>
                  );
                })()}
              </p>
              <div className="flex gap-2">
                <MotionButton
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    // Chỉ xóa các ô CHƯA có entry trong DB; ô có entry giữ nguyên giá trị
                    // để tránh lỡ tay làm mất điểm cũ. Muốn sửa thì gõ đè giá trị mới.
                    setStudentScores((prev) => {
                      const next: typeof prev = {};
                      for (const [k, v] of Object.entries(prev)) {
                        if (studentEntryIds[k]) next[k] = v;
                      }
                      return next;
                    });
                    setStudentRowNotes({});
                  }}
                  disabled={filledStudentCells === 0 || studentSaving || entryScoresLocked}
                  title="Chỉ xóa các ô vừa nhập tay; điểm đã lưu vẫn giữ — sửa giá trị rồi bấm Lưu để cập nhật."
                >
                  Xóa nhập tay
                </MotionButton>
                <MotionButton
                  type="button"
                  variant="primary"
                  onClick={submitStudentScores}
                  disabled={studentSaving || filledStudentCells === 0 || entryScoresLocked}
                >
                  {studentSaving ? "Đang lưu…" : `Lưu ${filledStudentCells || ""} điểm`.trim()}
                </MotionButton>
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-4 rounded-xl border border-dashed border-gray-300 px-4 py-6 text-center text-sm text-gray-500">
            Chọn một học sinh ở trên để bắt đầu nhập điểm theo môn × loại điểm.
          </p>
        )}
      </Card>
      </>
      ) : null}

      {mainTab === "achievements" && canManageAchievements ? (
      <Card hover={false}>
        <div className="mb-3 flex items-center gap-2">
          <Trophy className="h-4 w-4 text-primary" />
          <h3 className="font-semibold text-gray-900">Thành tích cá nhân học sinh</h3>
        </div>
        <p className="mb-2 text-xs text-gray-500">
          Chọn học sinh trong toàn trường — không phụ thuộc lớp đang chọn ở phần «Nhập điểm theo học sinh» phía trên.
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          <select
            value={achievementForm.studentId}
            onChange={(e) => setAchievementForm((p) => ({ ...p, studentId: e.target.value }))}
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
          >
            {studentsForAchievements.length === 0 ? (
              <option value="">Không có học sinh</option>
            ) : (
              studentsForAchievements.map((s) => (
                <option key={`ach-st-${s.id}`} value={s.id}>
                  {s.name} ({s.className || "—"})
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

      {mainTab === "achievements" ? (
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
                  <td className="px-4 py-2 text-xs">
                    {achievementTypeOptions.find((opt) => opt.value === a.type)?.label || a.type}
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {achievementLevelOptions.find((opt) => opt.value === a.level)?.label || a.level}
                  </td>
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
      ) : null}

      {mainTab === "scores" ? (
      <>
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
      </>
      ) : null}

      {mainTab === "stats" ? (
      <>
      <Card hover={false}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-gray-200 bg-gray-50 p-1">
            <button
              type="button"
              onClick={() => setStatsTab("by-year")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                statsTab === "by-year" ? "bg-white text-primary shadow-sm" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <BookOpen className="h-4 w-4" />
              Tổng kết theo năm
            </button>
            <button
              type="button"
              onClick={() => setStatsTab("summary")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                statsTab === "summary" ? "bg-white text-primary shadow-sm" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <BarChart3 className="h-4 w-4" />
              Tổng kết cuối kỳ &amp; cuối năm
            </button>
          </div>
          <button
            type="button"
            onClick={() => void loadStatsResults()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
          >
            <Filter className="h-4 w-4" />
            Tải lại
          </button>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
              Năm học
            </label>
            <select
              value={statsYearFilter}
              onChange={(e) => setStatsYearFilter(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            >
              <option value="">Tất cả năm</option>
              {statsYearOptions.map((y) => (
                <option key={`year-${y}`} value={String(y)}>
                  {y}-{y + 1}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
              Lớp
            </label>
            <select
              value={statsClassFilter}
              onChange={(e) => setStatsClassFilter(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            >
              <option value="">Tất cả lớp</option>
              {classNames.map((cls) => (
                <option key={`stats-cls-${cls}`} value={cls}>
                  Lớp {cls}
                </option>
              ))}
            </select>
          </div>
          {statsTab === "summary" ? (
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
                Học kỳ
              </label>
              <select
                value={statsSemesterFilter}
                onChange={(e) => setStatsSemesterFilter(e.target.value as "YEAR" | "HK1" | "HK2")}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              >
                <option value="YEAR">Cả năm</option>
                <option value="HK1">Học kỳ 1</option>
                <option value="HK2">Học kỳ 2</option>
              </select>
            </div>
          ) : (
            <div className="hidden md:block" />
          )}
          <div className={statsTab === "summary" ? "" : "md:col-span-2"}>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
              Tìm tên / lớp
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={statsQuery}
                onChange={(e) => setStatsQuery(e.target.value)}
                placeholder="Nhập tên học sinh hoặc lớp…"
                className="w-full rounded-xl border border-gray-200 px-9 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              />
            </div>
          </div>
        </div>
      </Card>

      {statsTab === "by-year" ? (
        <Card hover={false}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="font-semibold text-gray-900">Quá trình học từng năm của mỗi học sinh</h3>
            <span className="text-xs text-gray-500">{filteredYearStats.length} bản ghi</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] border-collapse text-left">
              <thead className="border-b border-gray-200 bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-sm font-semibold text-gray-700">Học sinh</th>
                  <th className="px-3 py-2 text-sm font-semibold text-gray-700">Lớp</th>
                  <th className="px-3 py-2 text-sm font-semibold text-gray-700">Năm học</th>
                  <th className="px-3 py-2 text-sm font-semibold text-gray-700">TB cả năm</th>
                  <th className="px-3 py-2 text-sm font-semibold text-gray-700">Xếp loại</th>
                  <th className="px-3 py-2 text-sm font-semibold text-gray-700">Hạnh kiểm</th>
                  <th className="px-3 py-2 text-sm font-semibold text-gray-700">Hạng khối / trường</th>
                  <th className="px-3 py-2 text-sm font-semibold text-gray-700">Tình trạng</th>
                  <th className="px-3 py-2 text-sm font-semibold text-gray-700"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredYearStats.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-3 py-8 text-center text-sm text-gray-500">
                      Chưa có dữ liệu tổng kết năm khớp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  filteredYearStats.map((r) => {
                    const graduated = isGraduated(r);
                    return (
                      <tr key={`yr-${r.id}`} className="hover:bg-gray-50/70">
                        <td className="px-3 py-2 text-sm font-medium text-gray-900">{r.studentName}</td>
                        <td className="px-3 py-2 text-sm text-gray-700">{r.className || "—"}</td>
                        <td className="px-3 py-2 text-sm text-gray-700">
                          {r.year}-{r.year + 1}
                        </td>
                        <td className="px-3 py-2 text-sm font-semibold text-gray-900">
                          {r.avgYearScore ?? "—"}
                        </td>
                        <td className="px-3 py-2 text-sm">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${classificationBadgeClass(r.classification)}`}>
                            {classificationToVi(r.classification)}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-sm text-gray-700">{r.conduct || "—"}</td>
                        <td className="px-3 py-2 text-sm text-gray-700">
                          {r.rankInGrade ?? "—"} / {r.rankInSchool ?? "—"}
                        </td>
                        <td className="px-3 py-2 text-sm">
                          {graduated ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                              <GraduationCap className="h-3.5 w-3.5" />
                              Đã tốt nghiệp
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                              Đang học
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right text-sm">
                          {graduated ? (
                            <button
                              type="button"
                              onClick={() => void openTranscript(r.studentId)}
                              className="inline-flex items-center gap-1 rounded-lg border border-primary/30 bg-primary/5 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/10"
                            >
                              <BookOpen className="h-3.5 w-3.5" />
                              Học bạ
                            </button>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card hover={false}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="font-semibold text-gray-900">
              {statsSemesterFilter === "YEAR" ? "Tổng kết cuối năm" : `Tổng kết ${statsSemesterFilter === "HK1" ? "học kỳ 1" : "học kỳ 2"}`}
            </h3>
            <span className="text-xs text-gray-500">
              {(statsSemesterFilter === "YEAR" ? filteredYearStats : filteredSemesterStats).length} bản ghi
            </span>
          </div>
          <div className="overflow-x-auto">
            {statsSemesterFilter === "YEAR" ? (
              <table className="w-full min-w-[940px] border-collapse text-left">
                <thead className="border-b border-gray-200 bg-gray-50">
                  <tr>
                    <th className="px-3 py-2 text-sm font-semibold text-gray-700">Học sinh</th>
                    <th className="px-3 py-2 text-sm font-semibold text-gray-700">Lớp</th>
                    <th className="px-3 py-2 text-sm font-semibold text-gray-700">Năm học</th>
                    <th className="px-3 py-2 text-sm font-semibold text-gray-700">TB cả năm</th>
                    <th className="px-3 py-2 text-sm font-semibold text-gray-700">Xếp loại</th>
                    <th className="px-3 py-2 text-sm font-semibold text-gray-700">Hạnh kiểm</th>
                    <th className="px-3 py-2 text-sm font-semibold text-gray-700">Hạng khối / trường</th>
                    <th className="px-3 py-2 text-sm font-semibold text-gray-700">Kết quả</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredYearStats.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-3 py-8 text-center text-sm text-gray-500">
                        Chưa có dữ liệu tổng kết năm khớp bộ lọc.
                      </td>
                    </tr>
                  ) : (
                    filteredYearStats.map((r) => {
                      const pass = passLabel(r.avgYearScore, r.classification);
                      return (
                        <tr key={`sum-yr-${r.id}`} className="hover:bg-gray-50/70">
                          <td className="px-3 py-2 text-sm font-medium text-gray-900">{r.studentName}</td>
                          <td className="px-3 py-2 text-sm text-gray-700">{r.className || "—"}</td>
                          <td className="px-3 py-2 text-sm text-gray-700">
                            {r.year}-{r.year + 1}
                          </td>
                          <td className="px-3 py-2 text-sm font-semibold text-gray-900">
                            {r.avgYearScore ?? "—"}
                          </td>
                          <td className="px-3 py-2 text-sm">
                            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${classificationBadgeClass(r.classification)}`}>
                              {classificationToVi(r.classification)}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-sm text-gray-700">{r.conduct || "—"}</td>
                          <td className="px-3 py-2 text-sm text-gray-700">
                            {r.rankInGrade ?? "—"} / {r.rankInSchool ?? "—"}
                          </td>
                          <td className="px-3 py-2 text-sm">
                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${pass.cls}`}>
                              {pass.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            ) : (
              <table className="w-full min-w-[860px] border-collapse text-left">
                <thead className="border-b border-gray-200 bg-gray-50">
                  <tr>
                    <th className="px-3 py-2 text-sm font-semibold text-gray-700">Học sinh</th>
                    <th className="px-3 py-2 text-sm font-semibold text-gray-700">Lớp</th>
                    <th className="px-3 py-2 text-sm font-semibold text-gray-700">Năm học</th>
                    <th className="px-3 py-2 text-sm font-semibold text-gray-700">Học kỳ</th>
                    <th className="px-3 py-2 text-sm font-semibold text-gray-700">TB học kỳ</th>
                    <th className="px-3 py-2 text-sm font-semibold text-gray-700">Xếp loại</th>
                    <th className="px-3 py-2 text-sm font-semibold text-gray-700">Hạnh kiểm</th>
                    <th className="px-3 py-2 text-sm font-semibold text-gray-700">Hạng lớp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredSemesterStats.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-3 py-8 text-center text-sm text-gray-500">
                        Chưa có dữ liệu tổng kết học kỳ khớp bộ lọc.
                      </td>
                    </tr>
                  ) : (
                    filteredSemesterStats.map((r) => (
                      <tr key={`sum-sem-${r.id}`} className="hover:bg-gray-50/70">
                        <td className="px-3 py-2 text-sm font-medium text-gray-900">{r.studentName}</td>
                        <td className="px-3 py-2 text-sm text-gray-700">{r.className || "—"}</td>
                        <td className="px-3 py-2 text-sm text-gray-700">
                          {r.year}-{r.year + 1}
                        </td>
                        <td className="px-3 py-2 text-sm text-gray-700">{r.semesterName}</td>
                        <td className="px-3 py-2 text-sm font-semibold text-gray-900">{r.avgScore ?? "—"}</td>
                        <td className="px-3 py-2 text-sm">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${classificationBadgeClass(r.classification)}`}>
                            {classificationToVi(r.classification)}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-sm text-gray-700">{r.conduct || "—"}</td>
                        <td className="px-3 py-2 text-sm text-gray-700">{r.rankInClass ?? "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </Card>
      )}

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
      </>
      ) : null}

      <Modal
        isOpen={transcriptStudentId !== null}
        onClose={closeTranscript}
        title="Học bạ học sinh"
        size="full"
      >
        {transcriptStudent ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50/60 p-4">
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-wide text-gray-500">Họ và tên</p>
                <p className="text-lg font-semibold text-gray-900">{transcriptStudent.name}</p>
                <p className="text-xs text-gray-500">
                  Mã HS: <span className="font-mono text-gray-800">{transcriptStudent.studentCode || "—"}</span> · Lớp gần nhất:{" "}
                  <span className="text-gray-800">{transcriptStudent.className || "—"}</span> ·{" "}
                  {activeStudentIds.has(transcriptStudent.id) ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                      Đang học
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                      <GraduationCap className="h-3 w-3" />
                      Đã tốt nghiệp
                    </span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={printTranscript}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary/90"
              >
                <Printer className="h-4 w-4" />
                In học bạ
              </button>
            </div>

            {transcriptLoading ? (
              <div className="rounded-xl border border-dashed border-gray-200 px-3 py-8 text-center text-sm text-gray-500">
                Đang tải dữ liệu học bạ…
              </div>
            ) : (
              <>
                <div>
                  <h4 className="mb-2 text-sm font-semibold text-gray-900">Quá trình học từng năm</h4>
                  <p className="mb-2 text-xs leading-relaxed text-gray-500">
                    Dòng <strong>chính thức</strong> chỉ có sau khi cả học kỳ I và II đã được khóa và hệ thống chạy tổng kết năm. Năm học đang diễn ra có thể hiển thị thêm dòng{" "}
                    <strong>tạm tính</strong> theo điểm các học kỳ đã tổng kết.
                  </p>
                  <div className="overflow-x-auto rounded-xl border border-gray-100">
                    <table className="w-full min-w-[860px] text-left">
                      <thead className="bg-gray-50">
                        <tr className="text-xs uppercase tracking-wide text-gray-500">
                          <th className="px-3 py-2">Năm học</th>
                          <th className="px-3 py-2">Lớp</th>
                          <th className="px-3 py-2">TB cả năm</th>
                          <th className="px-3 py-2">Xếp loại</th>
                          <th className="px-3 py-2">Hạnh kiểm</th>
                          <th className="px-3 py-2">Hạng khối</th>
                          <th className="px-3 py-2">Hạng trường</th>
                        </tr>
                      </thead>
                      <tbody>
                        {transcriptMergedYearRows.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-3 py-6 text-center text-sm text-gray-500">
                              Chưa có dữ liệu tổng kết năm hoặc học kỳ cho học sinh này.
                            </td>
                          </tr>
                        ) : (
                          transcriptMergedYearRows.map((y) => (
                            <tr
                              key={`tr-yr-${y.year}-${y.isProvisional ? "p" : "o"}`}
                              className={`border-t border-gray-100 text-sm text-gray-700 ${y.isProvisional ? "bg-amber-50/50" : ""}`}
                            >
                              <td className="px-3 py-2 align-top">
                                <div>
                                  {y.year}-{y.year + 1}
                                  {y.isProvisional ? (
                                    <span className="ml-2 inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                                      Tạm tính
                                    </span>
                                  ) : null}
                                </div>
                                {y.provisionalNote ? (
                                  <p className="mt-1 max-w-[22rem] text-[11px] leading-snug text-gray-500">
                                    {y.provisionalNote}
                                  </p>
                                ) : null}
                              </td>
                              <td className="px-3 py-2">{y.className || "—"}</td>
                              <td className="px-3 py-2 font-semibold">{y.avgYearScore ?? "—"}</td>
                              <td className="px-3 py-2">
                                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${classificationBadgeClass(y.classification)}`}>
                                  {classificationToVi(y.classification)}
                                </span>
                              </td>
                              <td className="px-3 py-2">{y.conduct || "—"}</td>
                              <td className="px-3 py-2">{y.rankInGrade ?? "—"}</td>
                              <td className="px-3 py-2">{y.rankInSchool ?? "—"}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-sm font-semibold text-gray-900">Tổng kết theo từng học kỳ</h4>
                  <div className="overflow-x-auto rounded-xl border border-gray-100">
                    <table className="w-full min-w-[760px] text-left">
                      <thead className="bg-gray-50">
                        <tr className="text-xs uppercase tracking-wide text-gray-500">
                          <th className="px-3 py-2">Năm học</th>
                          <th className="px-3 py-2">Học kỳ</th>
                          <th className="px-3 py-2">TB</th>
                          <th className="px-3 py-2">Xếp loại</th>
                          <th className="px-3 py-2">Hạnh kiểm</th>
                          <th className="px-3 py-2">Hạng lớp</th>
                        </tr>
                      </thead>
                      <tbody>
                        {transcriptSemesterRows.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-3 py-6 text-center text-sm text-gray-500">
                              Chưa có dữ liệu tổng kết học kỳ.
                            </td>
                          </tr>
                        ) : (
                          [...transcriptSemesterRows]
                            .sort(
                              (a, b) =>
                                a.year - b.year ||
                                a.semesterName.localeCompare(b.semesterName),
                            )
                            .map((s) => (
                              <tr
                                key={`tr-sem-${s.id}`}
                                className="border-t border-gray-100 text-sm text-gray-700"
                              >
                                <td className="px-3 py-2">
                                  {s.year}-{s.year + 1}
                                </td>
                                <td className="px-3 py-2">{s.semesterName}</td>
                                <td className="px-3 py-2 font-semibold">{s.avgScore ?? "—"}</td>
                                <td className="px-3 py-2">
                                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${classificationBadgeClass(s.classification)}`}>
                                    {classificationToVi(s.classification)}
                                  </span>
                                </td>
                                <td className="px-3 py-2">{s.conduct || "—"}</td>
                                <td className="px-3 py-2">{s.rankInClass ?? "—"}</td>
                              </tr>
                            ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-sm font-semibold text-gray-900">Điểm theo môn từng năm</h4>
                  {transcriptSubjectMatrix.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-gray-200 px-3 py-6 text-center text-sm text-gray-500">
                      Chưa có dữ liệu điểm chi tiết.
                    </p>
                  ) : (
                    transcriptSubjectMatrix.map((g) => (
                      <div key={`tr-mat-${g.year}`} className="rounded-xl border border-gray-100">
                        <div className="border-b border-gray-100 bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-800">
                          Năm học {g.year}-{g.year + 1}
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[520px] text-left">
                            <thead className="bg-white">
                              <tr className="text-xs uppercase tracking-wide text-gray-500">
                                <th className="px-3 py-2">Môn học</th>
                                <th className="px-3 py-2 text-center">HK 1</th>
                                <th className="px-3 py-2 text-center">HK 2</th>
                                <th className="px-3 py-2 text-center">Cả năm</th>
                              </tr>
                            </thead>
                            <tbody>
                              {g.rows.length === 0 ? (
                                <tr>
                                  <td colSpan={4} className="px-3 py-4 text-center text-sm text-gray-500">
                                    Chưa có điểm.
                                  </td>
                                </tr>
                              ) : (
                                g.rows.map((row) => (
                                  <tr
                                    key={`mat-${g.year}-${row.subject}`}
                                    className="border-t border-gray-100 text-sm text-gray-700"
                                  >
                                    <td className="px-3 py-2 font-medium text-gray-900">{row.subject}</td>
                                    <td className="px-3 py-2 text-center">{row.hk1 ?? "—"}</td>
                                    <td className="px-3 py-2 text-center">{row.hk2 ?? "—"}</td>
                                    <td className="px-3 py-2 text-center font-semibold">{row.yearAvg ?? "—"}</td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        ) : null}
      </Modal>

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
