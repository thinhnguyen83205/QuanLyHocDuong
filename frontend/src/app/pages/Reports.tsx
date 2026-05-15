import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Printer, Download, BookOpen, ClipboardList, GraduationCap } from "lucide-react";
import { api } from "../../lib/api";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";
import {
  buildSubjectMatrix,
  classificationToVi,
  downloadCsv,
  mergeYearJourneyRows,
  printSemesterScores,
  printTranscript,
  type TranscriptGradeEntry,
  type TranscriptSemesterRow,
  type TranscriptSubjectYearGroup,
  type TranscriptYearRow,
} from "../../lib/transcript";

interface StudentOption {
  id: number;
  name: string;
  className: string;
  studentCode?: string;
}

interface SemesterRow {
  id: number;
  name: string;
  year: number;
  status: string;
}

interface ApiYearResultRow extends TranscriptYearRow {
  id?: number;
}

interface ApiSemesterResultRow {
  id: number;
  year: number;
  semesterName: string;
  className: string;
  avgScore: number;
  classification: string;
  conduct: string | null;
  rankInClass: number | null;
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

function normalizeVi(input: string) {
  return input
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function parseGradeFromClassName(className?: string | null): number | null {
  const value = String(className || "").trim();
  const m = /^(\d{1,2})/.exec(value);
  if (!m) return null;
  const grade = Number(m[1]);
  if (!Number.isFinite(grade)) return null;
  return grade;
}

function buildFixedTranscriptScope(
  className: string | undefined,
  transcriptMergedYearRows: TranscriptYearRow[],
  subjectMatrix: TranscriptSubjectYearGroup[],
) {
  const grade = parseGradeFromClassName(className);
  const targetCount =
    grade != null && grade >= 10 && grade <= 12 ? Math.max(1, Math.min(3, grade - 9)) : null;

  const years = new Set<number>();
  transcriptMergedYearRows.forEach((y) => years.add(y.year));
  subjectMatrix.forEach((m) => years.add(m.year));
  const sorted = Array.from(years).sort((a, b) => a - b);
  if (sorted.length === 0) {
    return {
      yearPlan: [] as Array<{ year: number; gradeLabel: number }>,
      yearRows: [] as TranscriptYearRow[],
      subjectMatrix: [] as TranscriptSubjectYearGroup[],
    };
  }

  const yearPlan =
    targetCount == null
      ? sorted.map((year) => ({ year, gradeLabel: grade ?? 10 }))
      : (() => {
          const anchor = sorted[sorted.length - 1];
          return Array.from({ length: targetCount }, (_x, idx) => ({
            year: anchor - (targetCount - 1 - idx),
            gradeLabel: 10 + idx,
          }));
        })();

  const byYear = new Map<number, TranscriptYearRow>();
  transcriptMergedYearRows.forEach((y) => byYear.set(y.year, y));
  const scopedYearRows: TranscriptYearRow[] = yearPlan.map(({ year, gradeLabel }) => {
    const row = byYear.get(year);
    if (!row) {
      return {
        year,
        className: `Lớp ${gradeLabel}`,
        avgYearScore: null,
        classification: "—",
        conduct: null,
        rankInGrade: undefined,
        rankInSchool: undefined,
        achievements: [],
        isProvisional: true,
        provisionalNote: "Thiếu dữ liệu năm học này trong hệ thống.",
      } as TranscriptYearRow;
    }
    return {
      ...row,
      className: `Lớp ${gradeLabel}`,
    } as TranscriptYearRow;
  });

  const matrixByYear = new Map<number, TranscriptSubjectYearGroup>();
  subjectMatrix.forEach((m) => matrixByYear.set(m.year, m));
  const scopedMatrix = yearPlan.map(({ year }) => matrixByYear.get(year) ?? { year, rows: [] });

  return {
    yearPlan,
    yearRows: scopedYearRows,
    subjectMatrix: scopedMatrix,
  };
}

const scoreTypeViMap: Record<string, string> = {
  ORAL: "Vấn đáp",
  QUIZ_15M: "15 phút",
  ASSIGNMENT: "Bài tập",
  DISCUSSION: "Thảo luận",
  PRESENTATION: "Thuyết trình",
  MIDTERM: "Giữa kỳ",
  FINAL: "Cuối kỳ",
  FINAL_EXAM: "Thi cuối kỳ",
  RESEARCH: "Nghiên cứu",
  EXPERIMENT: "Thực hành",
  REPORT: "Báo cáo",
  PRODUCT: "Sản phẩm",
  ATTITUDE: "Thái độ",
  TEAMWORK: "Làm việc nhóm",
  PROBLEM_SOLVING: "GQVĐ",
};

const Reports = () => {
  const [reportTab, setReportTab] = useState<"semester" | "transcript">("semester");
  const [classNames, setClassNames] = useState<string[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [semesters, setSemesters] = useState<SemesterRow[]>([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [studentQuery, setStudentQuery] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null);
  const [multiStudentIds, setMultiStudentIds] = useState<number[]>([]);
  const [multiPrinting, setMultiPrinting] = useState(false);
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>("");
  const [skipEmptyOnBulkPrint, setSkipEmptyOnBulkPrint] = useState(true);

  const [semesterEntries, setSemesterEntries] = useState<TranscriptGradeEntry[]>([]);
  const [semesterSummary, setSemesterSummary] = useState<TranscriptSemesterRow | null>(null);
  const [semesterLoading, setSemesterLoading] = useState(false);

  const [transcriptYearRows, setTranscriptYearRows] = useState<ApiYearResultRow[]>([]);
  const [transcriptSemesterRows, setTranscriptSemesterRows] = useState<ApiSemesterResultRow[]>([]);
  const [transcriptEntries, setTranscriptEntries] = useState<TranscriptGradeEntry[]>([]);
  const [transcriptLoading, setTranscriptLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get<string[]>("meta/class-names"),
      api.get<StudentOption[]>("students"),
      api.get<SemesterRow[]>("semester"),
    ])
      .then(([classRes, stuRes, semRes]) => {
        if (cancelled) return;
        const classes = Array.isArray(classRes.data) ? classRes.data : [];
        const stu = Array.isArray(stuRes.data) ? stuRes.data : [];
        const sems = Array.isArray(semRes.data) ? semRes.data : [];
        setClassNames(classes);
        setStudents(stu);
        setSemesters(sems);
        if (sems[0]) setSelectedSemesterId(String(sems[0].id));
      })
      .catch(() => {
        if (!cancelled) {
          setClassNames([]);
          setStudents([]);
          setSemesters([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const studentsInClass = useMemo(() => {
    if (!selectedClass) return students;
    return students.filter((s) => s.className === selectedClass);
  }, [students, selectedClass]);

  const studentMatches = useMemo(() => {
    const q = normalizeVi(studentQuery.trim());
    if (!q) return studentsInClass;
    return studentsInClass.filter(
      (s) =>
        normalizeVi(s.name).includes(q) ||
        normalizeVi(String(s.studentCode || "")).includes(q),
    );
  }, [studentsInClass, studentQuery]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || null,
    [students, selectedStudentId],
  );

  const selectedSemester = useMemo(
    () => semesters.find((s) => String(s.id) === selectedSemesterId) || null,
    [semesters, selectedSemesterId],
  );

  // ===== Tab 1: Bảng điểm theo học kỳ =====
  const loadSemesterScores = useCallback(async () => {
    if (selectedStudentId == null || !selectedSemesterId) {
      setSemesterEntries([]);
      setSemesterSummary(null);
      return;
    }
    setSemesterLoading(true);
    try {
      const [entriesRes, summaryRes] = await Promise.all([
        api.get<TranscriptGradeEntry[]>("grades/entries", {
          params: { studentId: selectedStudentId, semesterId: Number(selectedSemesterId) },
        }),
        api.get<TranscriptSemesterRow[]>("results/semester", {
          params: { studentId: selectedStudentId, semesterId: Number(selectedSemesterId) },
        }),
      ]);
      setSemesterEntries(Array.isArray(entriesRes.data) ? entriesRes.data : []);
      const sumList = Array.isArray(summaryRes.data) ? summaryRes.data : [];
      setSemesterSummary(sumList[0] || null);
    } catch {
      setSemesterEntries([]);
      setSemesterSummary(null);
    } finally {
      setSemesterLoading(false);
    }
  }, [selectedStudentId, selectedSemesterId]);

  useEffect(() => {
    if (reportTab === "semester") void loadSemesterScores();
  }, [reportTab, loadSemesterScores]);

  // ===== Tab 2: Học bạ =====
  const loadTranscript = useCallback(async () => {
    if (selectedStudentId == null) {
      setTranscriptYearRows([]);
      setTranscriptSemesterRows([]);
      setTranscriptEntries([]);
      return;
    }
    setTranscriptLoading(true);
    try {
      const [yr, sem, er] = await Promise.all([
        api.get<ApiYearResultRow[]>("results/year", {
          params: { studentId: selectedStudentId },
        }),
        api.get<ApiSemesterResultRow[]>("results/semester", {
          params: { studentId: selectedStudentId },
        }),
        api.get<TranscriptGradeEntry[]>("grades/entries", {
          params: { studentId: selectedStudentId },
        }),
      ]);
      setTranscriptYearRows(Array.isArray(yr.data) ? yr.data : []);
      setTranscriptSemesterRows(Array.isArray(sem.data) ? sem.data : []);
      setTranscriptEntries(Array.isArray(er.data) ? er.data : []);
    } catch {
      setTranscriptYearRows([]);
      setTranscriptSemesterRows([]);
      setTranscriptEntries([]);
    } finally {
      setTranscriptLoading(false);
    }
  }, [selectedStudentId]);

  useEffect(() => {
    if (reportTab === "transcript") void loadTranscript();
  }, [reportTab, loadTranscript]);

  const subjectMatrix: TranscriptSubjectYearGroup[] = useMemo(
    () => buildSubjectMatrix(transcriptEntries),
    [transcriptEntries],
  );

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

  const transcriptScope = useMemo(
    () => buildFixedTranscriptScope(selectedStudent?.className, transcriptMergedYearRows, subjectMatrix),
    [selectedStudent?.className, transcriptMergedYearRows, subjectMatrix],
  );
  const transcriptYearPlan = transcriptScope.yearPlan;
  const filteredTranscriptYearRows = transcriptScope.yearRows;
  const filteredSubjectMatrix = transcriptScope.subjectMatrix;

  // semester table grouped by subject
  const semesterRows = useMemo(() => {
    type Group = {
      subject: string;
      regular: Array<{ type: string; value: number }>;
      periodic: Array<{ type: string; value: number }>;
      finalExam: Array<{ type: string; value: number }>;
      behavior: Array<{ type: string; value: number }>;
      weighted: number | null;
    };
    const groups = new Map<string, Group>();
    const weightOf = (type: string) => {
      if (type === "MIDTERM") return 2;
      if (type === "FINAL" || type === "FINAL_EXAM") return 3;
      return 1;
    };
    for (const e of semesterEntries) {
      const subject = e.subjectId == null ? "Đánh giá hành vi" : e.subjectName || "Đánh giá chung";
      if (!groups.has(subject)) {
        groups.set(subject, {
          subject,
          regular: [],
          periodic: [],
          finalExam: [],
          behavior: [],
          weighted: null,
        });
      }
      const g = groups.get(subject)!;
      const item = { type: e.scoreType, value: Number(e.scoreValue) };
      if (e.category === "BEHAVIORAL" || e.category === "BEHAVIOR") g.behavior.push(item);
      else if (e.category === "FINAL_EXAM") g.finalExam.push(item);
      else if (e.category === "PERIODIC") g.periodic.push(item);
      else g.regular.push(item);
    }
    for (const g of groups.values()) {
      let num = 0;
      let den = 0;
      [...g.regular, ...g.periodic, ...g.finalExam].forEach((x) => {
        const w = weightOf(x.type);
        num += x.value * w;
        den += w;
      });
      g.weighted = den > 0 ? Number((num / den).toFixed(2)) : null;
    }
    return Array.from(groups.values()).sort((a, b) => a.subject.localeCompare(b.subject, "vi"));
  }, [semesterEntries]);

  const handlePrintSemester = () => {
    if (!selectedStudent || !selectedSemester) return;
    printSemesterScores({
      student: {
        id: selectedStudent.id,
        name: selectedStudent.name,
        studentCode: selectedStudent.studentCode,
        className: selectedStudent.className,
        isActive: true,
      },
      semesterLabel: `${selectedSemester.name} ${selectedSemester.year}-${selectedSemester.year + 1}`,
      entries: semesterEntries,
      semesterSummary,
    });
  };

  const handlePrintSemesterMulti = async () => {
    if (!selectedSemester) {
      alert("Chọn học kỳ trước khi in hàng loạt.");
      return;
    }
    if (selectedMultiStudents.length === 0) {
      alert("Chọn ít nhất một học sinh để in bảng điểm hàng loạt.");
      return;
    }
    setMultiPrinting(true);
    try {
      let printedCount = 0;
      let skippedCount = 0;
      for (const stu of selectedMultiStudents) {
        const [entriesRes, summaryRes] = await Promise.all([
          api.get<TranscriptGradeEntry[]>("grades/entries", {
            params: { studentId: stu.id, semesterId: Number(selectedSemester.id) },
          }),
          api.get<TranscriptSemesterRow[]>("results/semester", {
            params: { studentId: stu.id, semesterId: Number(selectedSemester.id) },
          }),
        ]);
        const entries = Array.isArray(entriesRes.data) ? entriesRes.data : [];
        const sumList = Array.isArray(summaryRes.data) ? summaryRes.data : [];
        if (skipEmptyOnBulkPrint && entries.length === 0) {
          skippedCount += 1;
          continue;
        }
        printSemesterScores({
          student: {
            id: stu.id,
            name: stu.name,
            studentCode: stu.studentCode,
            className: stu.className,
            isActive: true,
          },
          semesterLabel: `${selectedSemester.name} ${selectedSemester.year}-${selectedSemester.year + 1}`,
          entries,
          semesterSummary: sumList[0] || null,
        });
        printedCount += 1;
      }
      if (skipEmptyOnBulkPrint && skippedCount > 0) {
        alert(`Đã mở in ${printedCount} học sinh, bỏ qua ${skippedCount} học sinh chưa có dữ liệu điểm học kỳ.`);
      }
    } catch {
      alert("In bảng điểm hàng loạt thất bại. Vui lòng thử lại.");
    } finally {
      setMultiPrinting(false);
    }
  };

  const handleExportSemesterCsv = () => {
    if (!selectedStudent || !selectedSemester) return;
    const tag = `${selectedSemester.name}-${selectedSemester.year}-${selectedStudent.studentCode || selectedStudent.id}`;
    const flat = (items: Array<{ type: string; value: number }>) =>
      items.map((x) => `${scoreTypeViMap[x.type] || x.type}: ${x.value}`).join(" | ");
    downloadCsv(
      `bang-diem-${tag}.csv`,
      [
        "Học sinh",
        "Mã HS",
        "Lớp",
        "Học kỳ",
        "Môn / Đánh giá",
        "Điểm thường xuyên",
        "Điểm định kỳ",
        "Thi cuối kỳ",
        "Đánh giá hành vi",
        "TB có trọng số",
      ],
      semesterRows.map((g) => [
        selectedStudent.name,
        selectedStudent.studentCode || "",
        selectedStudent.className,
        `${selectedSemester.name} ${selectedSemester.year}-${selectedSemester.year + 1}`,
        g.subject,
        flat(g.regular),
        flat(g.periodic),
        flat(g.finalExam),
        flat(g.behavior),
        g.weighted ?? "",
      ]),
    );
  };

  const handlePrintTranscript = () => {
    if (!selectedStudent) return;
    printTranscript({
      student: {
        id: selectedStudent.id,
        name: selectedStudent.name,
        studentCode: selectedStudent.studentCode,
        className: selectedStudent.className,
        isActive: true,
      },
      yearRows: filteredTranscriptYearRows,
      subjectMatrix: filteredSubjectMatrix,
    });
  };

  const toggleMultiStudent = (id: number) => {
    setMultiStudentIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      return [...prev, id];
    });
  };

  const selectedMultiStudents = useMemo(
    () => students.filter((s) => multiStudentIds.includes(s.id)),
    [students, multiStudentIds],
  );

  const handlePrintTranscriptMulti = async () => {
    if (selectedMultiStudents.length === 0) {
      alert("Chọn ít nhất một học sinh để in học bạ hàng loạt.");
      return;
    }
    setMultiPrinting(true);
    try {
      let printedCount = 0;
      let skippedCount = 0;
      for (const stu of selectedMultiStudents) {
        const [yr, sem, er] = await Promise.all([
          api.get<ApiYearResultRow[]>("results/year", { params: { studentId: stu.id } }),
          api.get<ApiSemesterResultRow[]>("results/semester", { params: { studentId: stu.id } }),
          api.get<TranscriptGradeEntry[]>("grades/entries", { params: { studentId: stu.id } }),
        ]);
        const mergedRows = mergeYearJourneyRows(
          (Array.isArray(yr.data) ? yr.data : []).map((r) => ({
            year: r.year,
            className: r.className,
            avgYearScore: r.avgYearScore,
            classification: r.classification,
            conduct: r.conduct,
            rankInGrade: r.rankInGrade,
            rankInSchool: r.rankInSchool,
            achievements: r.achievements,
          })),
          (Array.isArray(sem.data) ? sem.data : []).map((s) => ({
            id: s.id,
            year: s.year,
            semesterName: s.semesterName,
            className: s.className,
            avgScore: s.avgScore,
            classification: s.classification,
            conduct: s.conduct,
          })),
        );
        const matrix = buildSubjectMatrix(Array.isArray(er.data) ? er.data : []);
        const scope = buildFixedTranscriptScope(stu.className, mergedRows, matrix);
        const hasAnyData =
          scope.yearRows.some((y) => y.avgYearScore != null || (Array.isArray(y.achievements) && y.achievements.length > 0)) ||
          scope.subjectMatrix.some((m) => m.rows.length > 0);
        if (skipEmptyOnBulkPrint && !hasAnyData) {
          skippedCount += 1;
          continue;
        }

        printTranscript({
          student: {
            id: stu.id,
            name: stu.name,
            studentCode: stu.studentCode,
            className: stu.className,
            isActive: true,
          },
          yearRows: scope.yearRows,
          subjectMatrix: scope.subjectMatrix,
        });
        printedCount += 1;
      }
      if (skipEmptyOnBulkPrint && skippedCount > 0) {
        alert(`Đã mở in ${printedCount} học sinh, bỏ qua ${skippedCount} học sinh chưa có dữ liệu học bạ.`);
      }
    } catch {
      alert("In học bạ hàng loạt thất bại. Vui lòng thử lại.");
    } finally {
      setMultiPrinting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-900">Báo cáo</h2>
        <p className="mt-1 text-sm text-gray-600">
          Xuất bảng điểm học kỳ và học bạ chi tiết để in cho phụ huynh hoặc cấp lại khi học sinh chuyển trường.
        </p>
      </div>

      <Card hover={false}>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setReportTab("semester")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              reportTab === "semester"
                ? "bg-primary text-white shadow-sm"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            Bảng điểm theo học kỳ
          </button>
          <button
            type="button"
            onClick={() => setReportTab("transcript")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              reportTab === "transcript"
                ? "bg-primary text-white shadow-sm"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            Học bạ học sinh
          </button>
        </div>
      </Card>

      {/* Bộ lọc + chọn HS */}
      <Card hover={false}>
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
              Lớp
            </label>
            <select
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                setSelectedStudentId(null);
              }}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            >
              <option value="">Tất cả lớp</option>
              {classNames.map((cls) => (
                <option key={cls} value={cls}>
                  Lớp {cls}
                </option>
              ))}
            </select>
          </div>
          {reportTab === "semester" ? (
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
                Học kỳ
              </label>
              <select
                value={selectedSemesterId}
                onChange={(e) => setSelectedSemesterId(e.target.value)}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              >
                {semesters.length === 0 ? (
                  <option value="">Chưa có học kỳ</option>
                ) : (
                  semesters.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.name} {s.year}-{s.year + 1} ({s.status})
                    </option>
                  ))
                )}
              </select>
            </div>
          ) : (
            <div className="hidden md:block" />
          )}
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
              Tìm học sinh (tên / mã)
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
                placeholder="Nhập tên hoặc mã HS…"
                className="w-full rounded-xl border border-gray-200 px-9 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              />
            </div>
          </div>
        </div>

        <div className="mt-4">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">
            Chọn học sinh ({studentMatches.length})
          </p>
          {studentMatches.length === 0 ? (
            <p className="rounded-xl border border-dashed border-gray-200 px-3 py-4 text-center text-sm text-gray-500">
              Không có học sinh khớp bộ lọc.
            </p>
          ) : (
            <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto">
              {studentMatches.map((s) => (
                <button
                  key={`stu-${s.id}`}
                  type="button"
                  onClick={() => setSelectedStudentId(s.id)}
                  className={`rounded-lg border px-3 py-1.5 text-left text-sm transition ${
                    selectedStudentId === s.id
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-gray-200 bg-white text-gray-700 hover:border-primary/40"
                  }`}
                >
                  <div className="font-medium">{s.name}</div>
                  <div className="text-[11px] text-gray-500">
                    {s.studentCode || "—"} · Lớp {s.className}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Phần kết quả */}
      {reportTab === "semester" ? (
        <Card hover={false}>
          <div className="mb-4 rounded-xl border border-gray-100 bg-gray-50/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-gray-600">
                Chọn nhiều học sinh để in bảng điểm theo học kỳ hàng loạt (mỗi học sinh một file/cửa sổ in riêng).
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setMultiStudentIds(studentMatches.map((s) => s.id))}
                  className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:border-primary/40"
                >
                  Chọn tất cả theo bộ lọc
                </button>
                <button
                  type="button"
                  onClick={() => setMultiStudentIds([])}
                  className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:border-primary/40"
                >
                  Bỏ chọn
                </button>
                <div className="inline-flex items-center gap-2">
                  <MotionButton
                    type="button"
                    variant="secondary"
                    onClick={handlePrintSemesterMulti}
                    disabled={!selectedSemester || selectedMultiStudents.length === 0 || multiPrinting}
                    title="Mỗi học sinh sẽ mở một cửa sổ in riêng"
                    className="min-w-[220px] justify-center"
                  >
                    <Printer className="h-4 w-4" />
                    {multiPrinting ? "Đang in hàng loạt…" : "In nhiều học sinh (theo học kỳ)"}
                  </MotionButton>
                  <span
                    className={`inline-flex min-w-[68px] items-center justify-center rounded-md border px-2 py-1 text-xs font-semibold ${
                      selectedMultiStudents.length > 0
                        ? "border-primary/30 bg-primary/10 text-primary"
                        : "border-gray-200 bg-white text-gray-400"
                    }`}
                  >
                    {selectedMultiStudents.length} đã chọn
                  </span>
                </div>
                <label className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2 py-1 text-xs text-gray-700">
                  <input
                    type="checkbox"
                    checked={skipEmptyOnBulkPrint}
                    onChange={(e) => setSkipEmptyOnBulkPrint(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-gray-300 text-primary focus:ring-primary/30"
                  />
                  Bỏ qua học sinh chưa có dữ liệu
                </label>
              </div>
            </div>
          </div>

          {!selectedStudent || !selectedSemester ? (
            <p className="rounded-xl border border-dashed border-gray-200 px-3 py-8 text-center text-sm text-gray-500">
              Chọn lớp, học kỳ và một học sinh để xem bảng điểm.
            </p>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">
                    Bảng điểm — {selectedStudent.name}
                  </h3>
                  <p className="text-sm text-gray-500">
                    Mã HS:{" "}
                    <span className="font-mono text-gray-700">
                      {selectedStudent.studentCode || "—"}
                    </span>{" "}
                    · Lớp {selectedStudent.className} · {selectedSemester.name}{" "}
                    {selectedSemester.year}-{selectedSemester.year + 1}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <MotionButton
                    type="button"
                    variant="secondary"
                    onClick={handleExportSemesterCsv}
                    disabled={semesterRows.length === 0}
                  >
                    <Download className="h-4 w-4" />
                    Xuất CSV
                  </MotionButton>
                  <MotionButton
                    type="button"
                    variant="primary"
                    onClick={handlePrintSemester}
                    disabled={semesterRows.length === 0}
                  >
                    <Printer className="h-4 w-4" />
                    In bảng điểm
                  </MotionButton>
                </div>
              </div>

              {semesterLoading ? (
                <p className="rounded-xl border border-dashed border-gray-200 px-3 py-6 text-center text-sm text-gray-500">
                  Đang tải dữ liệu…
                </p>
              ) : semesterRows.length === 0 ? (
                <p className="rounded-xl border border-dashed border-gray-200 px-3 py-6 text-center text-sm text-gray-500">
                  Chưa có dữ liệu điểm cho học sinh trong học kỳ này.
                </p>
              ) : (
                <>
                  <div className="overflow-x-auto rounded-xl border border-gray-100">
                    <table className="w-full min-w-[860px] text-left">
                      <thead className="bg-gray-50">
                        <tr className="text-xs uppercase tracking-wide text-gray-500">
                          <th className="px-3 py-2">Môn / Đánh giá</th>
                          <th className="px-3 py-2">Điểm thường xuyên</th>
                          <th className="px-3 py-2">Điểm định kỳ</th>
                          <th className="px-3 py-2">Thi cuối kỳ</th>
                          <th className="px-3 py-2">Đánh giá hành vi</th>
                          <th className="px-3 py-2">TB có trọng số</th>
                        </tr>
                      </thead>
                      <tbody>
                        {semesterRows.map((g) => (
                          <tr key={g.subject} className="border-t border-gray-100 text-sm text-gray-700 align-top">
                            <td className="px-3 py-2 font-medium text-gray-900">{g.subject}</td>
                            <td className="px-3 py-2">
                              {g.regular.length === 0 ? (
                                <span className="text-xs text-gray-400">—</span>
                              ) : (
                                g.regular.map((x, i) => (
                                  <span
                                    key={`${g.subject}-r-${i}`}
                                    className="mr-1 inline-flex rounded bg-sky-50 px-2 py-0.5 text-xs text-sky-800"
                                  >
                                    {scoreTypeViMap[x.type] || x.type}: {x.value}
                                  </span>
                                ))
                              )}
                            </td>
                            <td className="px-3 py-2">
                              {g.periodic.length === 0 ? (
                                <span className="text-xs text-gray-400">—</span>
                              ) : (
                                g.periodic.map((x, i) => (
                                  <span
                                    key={`${g.subject}-p-${i}`}
                                    className="mr-1 inline-flex rounded bg-violet-50 px-2 py-0.5 text-xs text-violet-800"
                                  >
                                    {scoreTypeViMap[x.type] || x.type}: {x.value}
                                  </span>
                                ))
                              )}
                            </td>
                            <td className="px-3 py-2">
                              {g.finalExam.length === 0 ? (
                                <span className="text-xs text-gray-400">—</span>
                              ) : (
                                g.finalExam.map((x, i) => (
                                  <span
                                    key={`${g.subject}-f-${i}`}
                                    className="mr-1 inline-flex rounded bg-emerald-50 px-2 py-0.5 text-xs text-emerald-800"
                                  >
                                    {scoreTypeViMap[x.type] || x.type}: {x.value}
                                  </span>
                                ))
                              )}
                            </td>
                            <td className="px-3 py-2">
                              {g.behavior.length === 0 ? (
                                <span className="text-xs text-gray-400">—</span>
                              ) : (
                                g.behavior.map((x, i) => (
                                  <span
                                    key={`${g.subject}-b-${i}`}
                                    className="mr-1 inline-flex rounded bg-amber-50 px-2 py-0.5 text-xs text-amber-800"
                                  >
                                    {scoreTypeViMap[x.type] || x.type}: {x.value}
                                  </span>
                                ))
                              )}
                            </td>
                            <td className="px-3 py-2 font-semibold">{g.weighted ?? "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {semesterSummary ? (
                    <div className="mt-4 grid gap-3 rounded-xl border border-gray-100 bg-gray-50/60 p-4 sm:grid-cols-4">
                      <div>
                        <p className="text-xs uppercase tracking-wide text-gray-500">
                          Điểm trung bình
                        </p>
                        <p className="mt-1 text-lg font-semibold text-gray-900">
                          {semesterSummary.avgScore ?? "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-wide text-gray-500">Xếp loại</p>
                        <p className="mt-1 text-sm font-medium text-gray-900">
                          {classificationToVi(semesterSummary.classification)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-wide text-gray-500">Hạnh kiểm</p>
                        <p className="mt-1 text-sm font-medium text-gray-900">
                          {semesterSummary.conduct || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-wide text-gray-500">Hạng lớp</p>
                        <p className="mt-1 text-sm font-medium text-gray-900">
                          {semesterSummary.rankInClass ?? "—"}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-4 rounded-xl border border-dashed border-gray-200 px-3 py-3 text-center text-xs text-gray-500">
                      Học kỳ này chưa được tổng kết — chỉ hiện điểm chi tiết, chưa có TB & xếp loại chính thức.
                    </p>
                  )}
                </>
              )}
            </>
          )}
        </Card>
      ) : (
        <Card hover={false}>
          <div className="mb-4 rounded-xl border border-gray-100 bg-gray-50/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-gray-600">
                Chọn nhiều học sinh để in hàng loạt (mỗi học sinh một file/cửa sổ in riêng), không cần chọn trước 1 học sinh.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setMultiStudentIds(studentMatches.map((s) => s.id))}
                  className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:border-primary/40"
                >
                  Chọn tất cả theo bộ lọc
                </button>
                <button
                  type="button"
                  onClick={() => setMultiStudentIds([])}
                  className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:border-primary/40"
                >
                  Bỏ chọn
                </button>
                <div className="inline-flex items-center gap-2">
                  <MotionButton
                    type="button"
                    variant="secondary"
                    onClick={handlePrintTranscriptMulti}
                    disabled={selectedMultiStudents.length === 0 || multiPrinting}
                    title="Mỗi học sinh sẽ mở một cửa sổ in riêng"
                    className="min-w-[180px] justify-center"
                  >
                    <Printer className="h-4 w-4" />
                    {multiPrinting ? "Đang in hàng loạt…" : "In nhiều học sinh"}
                  </MotionButton>
                  <span
                    className={`inline-flex min-w-[68px] items-center justify-center rounded-md border px-2 py-1 text-xs font-semibold ${
                      selectedMultiStudents.length > 0
                        ? "border-primary/30 bg-primary/10 text-primary"
                        : "border-gray-200 bg-white text-gray-400"
                    }`}
                  >
                    {selectedMultiStudents.length} đã chọn
                  </span>
                </div>
                <label className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2 py-1 text-xs text-gray-700">
                  <input
                    type="checkbox"
                    checked={skipEmptyOnBulkPrint}
                    onChange={(e) => setSkipEmptyOnBulkPrint(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-gray-300 text-primary focus:ring-primary/30"
                  />
                  Bỏ qua học sinh chưa có dữ liệu
                </label>
              </div>
            </div>
            <div className="mt-2 flex max-h-44 flex-wrap gap-2 overflow-y-auto">
              {studentMatches.map((s) => {
                const checked = multiStudentIds.includes(s.id);
                return (
                  <label
                    key={`multi-${s.id}`}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-1 text-xs ${
                      checked
                        ? "border-primary bg-primary/5 text-primary"
                        : "border-gray-200 bg-white text-gray-700"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleMultiStudent(s.id)}
                      className="h-3.5 w-3.5 rounded border-gray-300 text-primary focus:ring-primary/30"
                    />
                    <span className="font-medium">{s.name}</span>
                    <span className="text-[10px] text-gray-500">
                      {s.studentCode || "—"} · {s.className}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {!selectedStudent ? (
            <p className="rounded-xl border border-dashed border-gray-200 px-3 py-8 text-center text-sm text-gray-500">
              Chọn một học sinh nếu bạn muốn xem/in chi tiết học bạ từng bạn.
            </p>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">
                    Học bạ — {selectedStudent.name}
                  </h3>
                  <p className="text-sm text-gray-500">
                    Mã HS:{" "}
                    <span className="font-mono text-gray-700">
                      {selectedStudent.studentCode || "—"}
                    </span>{" "}
                    · Lớp {selectedStudent.className}
                  </p>
                </div>
                <MotionButton
                  type="button"
                  variant="primary"
                  onClick={handlePrintTranscript}
                  disabled={filteredTranscriptYearRows.length === 0 && filteredSubjectMatrix.length === 0}
                >
                  <Printer className="h-4 w-4" />
                  In học bạ
                </MotionButton>
              </div>

              {transcriptLoading ? (
                <p className="rounded-xl border border-dashed border-gray-200 px-3 py-6 text-center text-sm text-gray-500">
                  Đang tải dữ liệu học bạ…
                </p>
              ) : (
                <div className="space-y-5">
                  <div>
                    <h4 className="mb-2 text-sm font-semibold text-gray-900">
                      Quá trình học từng năm
                    </h4>
                    <p className="mb-2 text-xs leading-relaxed text-gray-500">
                      Dòng <strong>chính thức</strong> chỉ có sau khi cả học kỳ I và II đã được khóa và hệ thống chạy tổng kết năm. Năm học hiện tại có thể hiển thị thêm dòng{" "}
                      <strong>tạm tính</strong> theo các học kỳ đã tổng kết.
                    </p>
                    <p className="mb-2 text-xs leading-relaxed text-gray-500">
                      Học bạ được lọc theo khối hiện tại: lớp 12 in giai đoạn lớp 10–11–12, lớp 11 in từ lớp 10 đến hiện tại.
                    </p>
                    <div className="overflow-x-auto rounded-xl border border-gray-100">
                      <table className="w-full min-w-[820px] text-left">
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
                          {filteredTranscriptYearRows.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="px-3 py-6 text-center text-sm text-gray-500">
                                Chưa có dữ liệu tổng kết năm hoặc học kỳ.
                              </td>
                            </tr>
                          ) : (
                            filteredTranscriptYearRows.map((y) => (
                              <tr
                                key={`yr-${y.year}-${y.isProvisional ? "p" : "o"}`}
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
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${classificationBadgeClass(y.classification)}`}
                                  >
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

                  <div className="space-y-4">
                    <h4 className="text-sm font-semibold text-gray-900">Điểm theo môn từng năm</h4>
                    {filteredSubjectMatrix.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-gray-200 px-3 py-6 text-center text-sm text-gray-500">
                        Chưa có dữ liệu điểm chi tiết.
                      </p>
                    ) : (
                      filteredSubjectMatrix.map((g) => {
                        const plan = transcriptYearPlan.find((p) => p.year === g.year);
                        return (
                        <div key={`mat-${g.year}`} className="rounded-xl border border-gray-100">
                          <div className="border-b border-gray-100 bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-800">
                            <GraduationCap className="mr-2 inline h-4 w-4 text-primary" />
                            Năm học {g.year}-{g.year + 1}
                            {plan ? ` · Lớp ${plan.gradeLabel}` : ""}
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
                                    <td
                                      colSpan={4}
                                      className="px-3 py-4 text-center text-sm text-gray-500"
                                    >
                                      Chưa có điểm.
                                    </td>
                                  </tr>
                                ) : (
                                  g.rows.map((row) => (
                                    <tr
                                      key={`${g.year}-${row.subject}`}
                                      className="border-t border-gray-100 text-sm text-gray-700"
                                    >
                                      <td className="px-3 py-2 font-medium text-gray-900">
                                        {row.subject}
                                      </td>
                                      <td className="px-3 py-2 text-center">{row.hk1 ?? "—"}</td>
                                      <td className="px-3 py-2 text-center">{row.hk2 ?? "—"}</td>
                                      <td className="px-3 py-2 text-center font-semibold">
                                        {row.yearAvg ?? "—"}
                                      </td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      )}
    </div>
  );
};

export default Reports;
