import { useEffect, useState, useCallback, useMemo } from "react";
import { api } from "../../lib/api";
import { Card } from "../components/Card";
import { CalendarDays, Download, Printer } from "lucide-react";
import Modal from "../components/Modal";

interface AchievementItem {
  id: number;
  title: string;
  type?: "ACADEMIC" | "COMPETITION" | "SPORT" | "BEHAVIOR";
  reward: string | null;
  level: "SCHOOL" | "DISTRICT" | "PROVINCE" | "NATIONAL";
  year: number;
  description?: string | null;
  organization?: string | null;
  issuedDate?: string | null;
}

interface YearResult {
  id: number;
  studentName: string;
  className: string;
  year: number;
  avgYearScore: number;
  classification: string;
  conduct: string | null;
  rankInGrade: number;
  rankInSchool: number;
  achievements: AchievementItem[];
}

interface StudentYearRow {
  studentId: number;
  studentCode: string;
  fullName: string;
  className: string;
  gpa: number | null;
  conduct: string | null;
  absenceCount?: number;
  subjectScores?: Record<string, unknown> | null;
  achievement8Week?: string | null;
  achievementMidterm?: string | null;
  achievementFinal?: string | null;
}

interface TeacherYearRow {
  id: number;
  teacherId: number;
  teacherName: string;
  teacherCode: string;
  className: string;
  subjectCode: string;
  dayOfWeek: number;
  period: number;
}

interface TeacherOption {
  id: number;
  name: string;
  teacherCode: string;
}

interface GradeEntry {
  id: number;
  semesterId?: number | null;
  semesterName?: string | null;
  semesterYear?: number | null;
  subjectId: number | null;
  subjectName: string | null;
  academicYear: string;
  scoreType: string;
  category: string;
  scoreValue: number;
  evaluatedAt: string;
  evaluatorName: string | null;
  note: string | null;
}

type DetailModalSize = "lg" | "xl" | "full";

interface ReportOverview {
  periodType: "calendar_year" | "academic_year";
  periodValue: string;
  range: { startDate: string; endDate: string };
  totals: { students: number; teachers: number; classes: number };
  periodStats: Record<string, number>;
  generatedAt: string;
}

function makeDefaultAcademicYear() {
  const now = new Date();
  const y = now.getFullYear();
  const start = now.getMonth() >= 8 ? y : y - 1;
  return `${start}-${start + 1}`;
}

function levelLabel(level: AchievementItem["level"]) {
  if (level === "NATIONAL") return "Quốc gia";
  if (level === "PROVINCE") return "Tỉnh";
  if (level === "DISTRICT") return "Quận/Huyện";
  return "Trường";
}

function levelClass(level: AchievementItem["level"]) {
  if (level === "NATIONAL") return "bg-red-100 text-red-700";
  if (level === "PROVINCE") return "bg-blue-100 text-blue-700";
  if (level === "DISTRICT") return "bg-indigo-100 text-indigo-700";
  return "bg-gray-100 text-gray-700";
}

function isTopAchievement(a: AchievementItem) {
  if (a.level === "NATIONAL" || a.level === "PROVINCE") return true;
  const reward = String(a.reward || "").toLowerCase();
  return reward.includes("nhất") || reward.includes("giải nhất");
}

function scoreTypeToVi(value: string) {
  const map: Record<string, string> = {
    ORAL: "Điểm miệng",
    QUIZ_15M: "Điểm 15 phút",
    QUIZ_1P: "Điểm 1 tiết",
    MIDTERM: "Giữa kỳ",
    FINAL: "Cuối kỳ",
    FINAL_EXAM: "Thi cuối kỳ",
    ATTITUDE: "Thái độ học tập",
    TEAMWORK: "Làm việc nhóm",
    PROBLEM_SOLVING: "Giải quyết vấn đề",
  };
  return map[value] || value;
}

function achievementTypeToVi(value?: string) {
  const map: Record<string, string> = {
    ACADEMIC: "Học tập",
    COMPETITION: "Cuộc thi",
    SPORT: "Thể thao",
    BEHAVIOR: "Rèn luyện",
  };
  if (!value) return "—";
  return map[value] || value;
}

function periodStatKeyToVi(key: string) {
  const map: Record<string, string> = {
    studentCount: "Số học sinh trong kỳ",
    teacherCount: "Số giáo viên trong kỳ",
    classCount: "Số lớp trong kỳ",
    timetableSlotCount: "Số tiết thời khóa biểu",
    attendanceCount: "Số bản ghi điểm danh",
    semesterCount: "Số học kỳ liên quan",
    achievementsCount: "Số thành tích",
    finalizedSemesterCount: "Số học kỳ đã tổng kết",
    yearResultCount: "Số bản ghi tổng kết năm",
  };
  return map[key] || key;
}

function semesterLabel(entry: GradeEntry) {
  if (entry.semesterName && entry.semesterYear) return `${entry.semesterName} ${entry.semesterYear}`;
  if (entry.semesterName) return entry.semesterName;
  return "Chưa gán học kỳ";
}

function escapeCsvCell(raw: unknown) {
  const value = String(raw ?? "");
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>) {
  const csv = [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.map(escapeCsvCell).join(","))].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function YearResults() {
  const [periodType, setPeriodType] = useState<"calendar_year" | "academic_year">("calendar_year");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [academicYear, setAcademicYear] = useState(makeDefaultAcademicYear);
  const [overview, setOverview] = useState<ReportOverview | null>(null);
  const [rows, setRows] = useState<YearResult[]>([]);
  const [studentRows, setStudentRows] = useState<StudentYearRow[]>([]);
  const [teacherRows, setTeacherRows] = useState<TeacherYearRow[]>([]);
  const [classOptions, setClassOptions] = useState<string[]>([]);
  const [teacherOptions, setTeacherOptions] = useState<TeacherOption[]>([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [expandedRows, setExpandedRows] = useState<Record<number, boolean>>({});
  const [viewingStudent, setViewingStudent] = useState<StudentYearRow | null>(null);
  const [detailModalSize, setDetailModalSize] = useState<DetailModalSize>(() => {
    const saved = localStorage.getItem("reportStudentDetailModalSize");
    if (saved === "lg" || saved === "xl" || saved === "full") return saved;
    return "xl";
  });
  const [studentAchievements, setStudentAchievements] = useState<AchievementItem[]>([]);
  const [loadingAchievements, setLoadingAchievements] = useState(false);
  const [gradeEntries, setGradeEntries] = useState<GradeEntry[]>([]);
  const [loadingGradeEntries, setLoadingGradeEntries] = useState(false);

  const loadMeta = useCallback(async () => {
    try {
      const [{ data: classes }, { data: teachers }] = await Promise.all([
        api.get<string[]>("meta/class-names"),
        api.get<TeacherOption[]>("teachers"),
      ]);
      setClassOptions(Array.isArray(classes) ? classes : []);
      setTeacherOptions(Array.isArray(teachers) ? teachers : []);
    } catch {
      setClassOptions([]);
      setTeacherOptions([]);
    }
  }, []);

  const load = useCallback(async () => {
    const periodValue = periodType === "calendar_year" ? String(year) : academicYear;
    try {
      const { data: overviewData } = await api.get<ReportOverview>("reports/overview", {
        params: { periodType, periodValue },
      });
      setOverview(overviewData);
    } catch {
      setOverview(null);
    }

    if (periodType === "calendar_year") {
      try {
        const { data } = await api.get<YearResult[]>("results/year", { params: { year: Number(year) } });
        setRows(Array.isArray(data) ? data : []);
      } catch {
        setRows([]);
      }
      setStudentRows([]);
      setTeacherRows([]);
      return;
    }

    setRows([]);
    try {
      const { data: sRows } = await api.get<StudentYearRow[]>("students/by-year", {
        params: { academicYear },
      });
      setStudentRows(Array.isArray(sRows) ? sRows : []);
    } catch {
      setStudentRows([]);
    }
    try {
      const { data: tRows } = await api.get<TeacherYearRow[]>("timetable", {
        params: { academicYear },
      });
      setTeacherRows(Array.isArray(tRows) ? tRows : []);
    } catch {
      setTeacherRows([]);
    }
  }, [periodType, year, academicYear]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  const filteredCalendarRows = useMemo(
    () => rows.filter((r) => !selectedClass || r.className === selectedClass),
    [rows, selectedClass],
  );
  const filteredStudentRows = useMemo(
    () => studentRows.filter((r) => !selectedClass || r.className === selectedClass),
    [studentRows, selectedClass],
  );
  const filteredTeacherRows = useMemo(
    () => teacherRows.filter((r) => !selectedClass || r.className === selectedClass).filter((r) => !selectedTeacherId || String(r.teacherId) === selectedTeacherId),
    [teacherRows, selectedClass, selectedTeacherId],
  );

  const toggleExpanded = (id: number) => {
    setExpandedRows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  useEffect(() => {
    localStorage.setItem("reportStudentDetailModalSize", detailModalSize);
  }, [detailModalSize]);

  useEffect(() => {
    const loadStudentAchievements = async () => {
      if (!viewingStudent) {
        setStudentAchievements([]);
        return;
      }
      // Trang này mở chi tiết từ dữ liệu năm học; nếu không có studentId thì bỏ qua.
      if (!viewingStudent.studentId) {
        setStudentAchievements([]);
        return;
      }

      setLoadingAchievements(true);
      try {
        if (periodType === "academic_year") {
          const [startYearRaw, endYearRaw] = academicYear.split("-");
          const startYear = Number(startYearRaw);
          const endYear = Number(endYearRaw);
          const yearRequests = [startYear, endYear].filter((y, idx, arr) => Number.isInteger(y) && arr.indexOf(y) === idx);
          const responses = await Promise.all(
            yearRequests.map((y) =>
              api.get<AchievementItem[]>("achievements", {
                params: { studentId: viewingStudent.studentId, year: y },
              }),
            ),
          );
          const merged = responses.flatMap((r) => (Array.isArray(r.data) ? r.data : []));
          const unique = Array.from(new Map(merged.map((a) => [a.id, a])).values());
          setStudentAchievements(unique);
        } else {
          const y = Number(year);
          if (!Number.isInteger(y)) {
            setStudentAchievements([]);
          } else {
            const { data } = await api.get<AchievementItem[]>("achievements", {
              params: { studentId: viewingStudent.studentId, year: y },
            });
            setStudentAchievements(Array.isArray(data) ? data : []);
          }
        }
      } catch {
        setStudentAchievements([]);
      } finally {
        setLoadingAchievements(false);
      }
    };

    void loadStudentAchievements();
  }, [viewingStudent, periodType, academicYear, year]);

  useEffect(() => {
    const loadGradeEntries = async () => {
      if (!viewingStudent) {
        setGradeEntries([]);
        return;
      }
      if (periodType !== "academic_year") {
        setGradeEntries([]);
        return;
      }
      setLoadingGradeEntries(true);
      try {
        const { data } = await api.get<GradeEntry[]>("grades/entries", {
          params: {
            studentId: viewingStudent.studentId,
            academicYear,
          },
        });
        setGradeEntries(Array.isArray(data) ? data : []);
      } catch {
        setGradeEntries([]);
      } finally {
        setLoadingGradeEntries(false);
      }
    };
    void loadGradeEntries();
  }, [viewingStudent, periodType, academicYear]);

  const achievementCounts = useMemo(() => {
    const out = { SCHOOL: 0, DISTRICT: 0, PROVINCE: 0, NATIONAL: 0 };
    for (const a of studentAchievements) {
      if (a.level in out) out[a.level as keyof typeof out] += 1;
    }
    return out;
  }, [studentAchievements]);

  const subjectScoreDetails = useMemo(() => {
    const groups = new Map<
      string,
      {
        subjectName: string;
        semesters: Set<string>;
        regular: Array<{ type: string; value: number }>;
        periodic: Array<{ type: string; value: number }>;
        behavior: Array<{ type: string; value: number }>;
        weightedAvg: number | null;
      }
    >();
    for (const e of gradeEntries) {
      const key = String(e.subjectId ?? 0);
      const subjectName = e.subjectName || "Đánh giá chung";
      if (!groups.has(key)) {
        groups.set(key, {
          subjectName,
          semesters: new Set<string>(),
          regular: [],
          periodic: [],
          behavior: [],
          weightedAvg: null,
        });
      }
      const g = groups.get(key)!;
      g.semesters.add(semesterLabel(e));
      const item = { type: e.scoreType, value: Number(e.scoreValue) };
      if (e.category === "BEHAVIORAL") g.behavior.push(item);
      else if (e.category === "PERIODIC" || e.category === "FINAL_EXAM") g.periodic.push(item);
      else g.regular.push(item);
    }
    const out = Array.from(groups.values()).map((g) => {
      let num = 0;
      let den = 0;
      const weightOf = (type: string) => {
        if (type === "MIDTERM") return 2;
        if (type === "FINAL" || type === "FINAL_EXAM") return 3;
        return 1;
      };
      [...g.regular, ...g.periodic].forEach((s) => {
        const w = weightOf(s.type);
        num += s.value * w;
        den += w;
      });
      return { ...g, weightedAvg: den > 0 ? Number((num / den).toFixed(2)) : null };
    });
    return out.sort((a, b) => a.subjectName.localeCompare(b.subjectName));
  }, [gradeEntries]);

  const semesterScoreGroups = useMemo(() => {
    const groups = new Map<string, GradeEntry[]>();
    for (const e of gradeEntries) {
      const key = semesterLabel(e);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(e);
    }
    return Array.from(groups.entries());
  }, [gradeEntries]);

  const printStudentDetail = () => {
    if (!viewingStudent) return;
    const semSubjectMap = new Map<string, Record<string, number>>();
    for (const [sem, entries] of semesterScoreGroups) {
      const bySubject = new Map<string, { num: number; den: number }>();
      for (const e of entries) {
        if (e.category === "BEHAVIORAL") continue;
        const subject = e.subjectName || "Đánh giá chung";
        const w = e.scoreType === "MIDTERM" ? 2 : e.scoreType === "FINAL" || e.scoreType === "FINAL_EXAM" ? 3 : 1;
        if (!bySubject.has(subject)) bySubject.set(subject, { num: 0, den: 0 });
        const cell = bySubject.get(subject)!;
        cell.num += Number(e.scoreValue) * w;
        cell.den += w;
      }
      const avgObj: Record<string, number> = {};
      bySubject.forEach((v, k) => {
        avgObj[k] = v.den > 0 ? Number((v.num / v.den).toFixed(2)) : 0;
      });
      semSubjectMap.set(sem, avgObj);
    }

    const semNames = Array.from(semSubjectMap.keys());
    const hk1Name = semNames.find((s) => s.includes("HK1")) || semNames[0] || "Học kì I";
    const hk2Name = semNames.find((s) => s.includes("HK2")) || semNames[1] || "Học kì II";
    const subjectSet = new Set<string>();
    semSubjectMap.forEach((obj) => Object.keys(obj).forEach((s) => subjectSet.add(s)));
    const subjectRows = Array.from(subjectSet)
      .sort((a, b) => a.localeCompare(b))
      .map((subject) => {
        const hk1 = semSubjectMap.get(hk1Name)?.[subject];
        const hk2 = semSubjectMap.get(hk2Name)?.[subject];
        const yearAvg =
          hk1 != null && hk2 != null ? Number(((hk1 + hk2) / 2).toFixed(2)) : hk1 ?? hk2 ?? null;
        return `<tr>
          <td class="subject">${subject}</td>
          <td>${hk1 ?? "—"}</td>
          <td>${hk2 ?? "—"}</td>
          <td>${yearAvg ?? "—"}</td>
          <td class="comment"></td>
        </tr>`;
      })
      .join("");

    const achievementRows =
      studentAchievements.length > 0
        ? studentAchievements
            .map(
              (a) =>
                `<li>${a.title} — ${levelLabel(a.level)}${a.reward ? ` (${a.reward})` : ""}${a.organization ? `, ${a.organization}` : ""}</li>`,
            )
            .join("")
        : "<li>Không có</li>";

    const html = `
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Học bạ chi tiết ${viewingStudent.studentCode}</title>
        <style>
          @page { size: A4; margin: 22mm 22mm 22mm 32mm; }
          * { box-sizing: border-box; }
          body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.35; color: #000; margin: 0; }
          .page { min-height: 250mm; page-break-after: always; }
          .page:last-child { page-break-after: auto; }
          .center { text-align: center; }
          .upper { text-transform: uppercase; }
          .title-main { font-size: 18pt; font-weight: 700; text-transform: uppercase; }
          .title-sub { font-size: 15pt; font-weight: 700; text-transform: uppercase; }
          .title-sec { font-size: 14pt; font-weight: 700; text-transform: uppercase; text-align: center; margin: 10px 0 8px; }
          .section-title { font-size: 14pt; font-weight: 700; text-transform: uppercase; text-align: center; margin: 10px 0 8px; }
          .block { border: 1px solid #000; padding: 8px 10px; margin-top: 10px; }
          .line { display: inline-block; border-bottom: 1px dotted #000; min-width: 220px; height: 18px; vertical-align: bottom; padding: 0 4px; }
          .line-sm { min-width: 120px; }
          .line-lg { min-width: 300px; }
          .cover-box { width: 78%; margin: 28px auto 0; border: 1px solid #000; padding: 8px 10px; }
          .photo-box { position: absolute; right: 0; top: 58px; width: 3cm; height: 4cm; border: 1px solid #000; display:flex; align-items:center; justify-content:center; font-size:11pt; }
          .relative { position: relative; }
          .info-list { margin-top: 8px; }
          .info-row { margin: 4px 0; }
          .score-table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12.5pt; }
          .score-table th, .score-table td { border: 1px solid #000; padding: 4px 6px; vertical-align: middle; }
          .score-table th { text-align: center; font-weight: 700; }
          .score-table td { text-align: center; min-height: 1.2cm; height: 1.2cm; }
          .score-table .left { text-align: left; }
          .small { font-size: 12pt; }
          .italic { font-style: italic; }
          .achievements { margin: 8px 0 0 18px; }
          .sign-grid { width: 100%; border-collapse: collapse; margin-top: 10px; }
          .sign-grid td { width: 50%; text-align: center; vertical-align: top; padding-top: 4px; }
          .sig-space { height: 80px; }
          .hr-dash { text-align:center; margin-top:2px; }
          .sign-date { text-align: right; margin-top: 8px; }
          .sign-title { text-transform: uppercase; font-weight: 700; }
        </style>
      </head>
      <body>
        <div class="page">
          <div class="cover-box center">
            <div><b>TRƯỜNG THPT:</b> <span class="line line-lg"></span></div>
            <div style="margin-top:4px;"><b>Tỉnh/Thành phố:</b> <span class="line line-lg"></span></div>
            <div class="title-sub" style="margin-top:10px;">HỌC BẠ</div>
            <div class="title-sub" style="margin-top:2px;">TRUNG HỌC PHỔ THÔNG</div>
            <div class="small italic" style="margin-top:6px;">(Mẫu ban hành kèm theo Thông tư số 22/2021/TT-BGDĐT ngày 20 tháng 7 năm 2021)</div>
            <div style="margin-top:10px;"><b>Họ và tên học sinh:</b> <span class="line line-lg">${viewingStudent.fullName}</span></div>
            <div style="margin-top:8px;"><b>Số sổ đăng bộ:</b> <span class="line line-sm">${viewingStudent.studentCode}</span>/THPT</div>
          </div>
        </div>

        <div class="page">
          <div class="center upper" style="font-size:14pt;font-weight:700;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
          <div class="center" style="font-size:13pt;"><b>Độc lập - Tự do - Hạnh phúc</b></div>
          <div class="hr-dash">-----------------------</div>

          <div class="relative" style="margin-top:18px;">
            <div class="photo-box">(Ảnh 3x4cm)</div>
            <div class="center title-sub">HỌC BẠ</div>
            <div class="center title-sub">TRUNG HỌC PHỔ THÔNG</div>

            <div class="info-list">
              <div class="info-row"><b>Họ và tên:</b> <span class="line line-lg">${viewingStudent.fullName}</span> <b>Giới tính:</b> <span class="line line-sm"></span></div>
              <div class="info-row"><b>Ngày sinh:</b> <span class="line line-sm"></span> <b>tháng</b> <span class="line line-sm"></span> <b>năm</b> <span class="line line-sm"></span></div>
              <div class="info-row"><b>Nơi sinh:</b> <span class="line line-lg"></span></div>
              <div class="info-row"><b>Dân tộc:</b> <span class="line line-sm"></span></div>
              <div class="info-row"><b>Chỗ ở hiện tại:</b> <span class="line line-lg"></span></div>
              <div class="info-row"><b>Họ và tên cha:</b> <span class="line line-lg"></span> <b>Nghề nghiệp:</b> <span class="line line-sm"></span></div>
              <div class="info-row"><b>Họ và tên mẹ:</b> <span class="line line-lg"></span> <b>Nghề nghiệp:</b> <span class="line line-sm"></span></div>
            </div>
          </div>

          <div class="title-sec">QUÁ TRÌNH HỌC TẬP</div>
          <table class="score-table">
            <thead>
              <tr>
                <th>Năm học</th>
                <th>Lớp</th>
                <th>Tên trường, tỉnh/thành phố</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>${academicYear}</td><td>${viewingStudent.className || "—"}</td><td></td></tr>
              <tr><td>&nbsp;</td><td></td><td></td></tr>
              <tr><td>&nbsp;</td><td></td><td></td></tr>
              <tr><td>&nbsp;</td><td></td><td></td></tr>
              <tr><td>&nbsp;</td><td></td><td></td></tr>
            </tbody>
          </table>
        </div>

        <div class="page">
          <div class="title-sec">KẾT QUẢ HỌC TẬP VÀ RÈN LUYỆN</div>
          <div><b>Họ và tên:</b> ${viewingStudent.fullName} &nbsp;&nbsp; <b>Lớp:</b> ${viewingStudent.className || "—"} &nbsp;&nbsp; <b>Năm học:</b> ${academicYear}</div>

          <table class="score-table">
            <thead>
              <tr>
                <th rowspan="2">Môn học/Hoạt động giáo dục</th>
                <th colspan="3">Điểm trung bình môn hoặc mức đánh giá</th>
                <th rowspan="2">Nhận xét tiến bộ, ưu điểm nổi bật, hạn chế chủ yếu</th>
              </tr>
              <tr>
                <th>${hk1Name}</th>
                <th>${hk2Name}</th>
                <th>Cả năm</th>
              </tr>
            </thead>
            <tbody>
              ${subjectRows || `<tr><td colspan="5">Chưa có dữ liệu điểm</td></tr>`}
            </tbody>
          </table>

          <div class="section-title">Kết quả rèn luyện và thành tích</div>
          <table class="score-table">
            <thead>
              <tr>
                <th>Học kì</th>
                <th>Mức đánh giá rèn luyện</th>
                <th>Mức đánh giá học tập</th>
                <th>Tổng số buổi nghỉ học cả năm</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>${hk1Name}</td><td>${viewingStudent.conduct || "—"}</td><td>${viewingStudent.gpa ?? "—"}</td><td>${viewingStudent.absenceCount ?? 0}</td></tr>
              <tr><td>${hk2Name}</td><td>${viewingStudent.conduct || "—"}</td><td>${viewingStudent.gpa ?? "—"}</td><td>${viewingStudent.absenceCount ?? 0}</td></tr>
              <tr><td><b>Cả năm</b></td><td><b>${viewingStudent.conduct || "—"}</b></td><td><b>${viewingStudent.gpa ?? "—"}</b></td><td><b>${viewingStudent.absenceCount ?? 0}</b></td></tr>
            </tbody>
          </table>

          <div style="margin-top:10px;"><b>Thành tích cá nhân:</b></div>
          <ul class="achievements">${achievementRows}</ul>

          <div style="margin-top:10px;"><b>Nhận xét của giáo viên chủ nhiệm:</b></div>
          <div class="block" style="min-height:80px;">
            ${viewingStudent.achievementFinal || "................................................................................................................"}
          </div>

          <table class="sign-grid">
            <tr>
              <td><i>Xác nhận của giáo viên chủ nhiệm</i></td>
              <td class="sign-date"><i>............, ngày ...... tháng ...... năm ......</i></td>
            </tr>
            <tr>
              <td></td>
              <td class="sign-title">HIỆU TRƯỞNG</td>
            </tr>
            <tr>
              <td class="sig-space"></td>
              <td class="sig-space"></td>
            </tr>
            <tr>
              <td>(Ký và ghi rõ họ tên)</td>
              <td>(Ký, ghi rõ họ tên và đóng dấu)</td>
            </tr>
          </table>
        </div>
      </body>
      </html>`;
    const w = window.open("", "_blank", "width=1100,height=780");
    if (!w) return;
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    w.print();
  };

  const exportCalendarCsv = () => {
    const reportYear = periodType === "calendar_year" ? year : new Date().getFullYear();
    downloadCsv(
      `bao-cao-nam-${reportYear}.csv`,
      ["Học sinh", "Lớp", "Điểm TB năm", "Xếp loại", "Hạnh kiểm", "Hạng khối", "Hạng trường", "Số thành tích"],
      filteredCalendarRows.map((r) => [
        r.studentName,
        r.className,
        r.avgYearScore,
        r.classification,
        r.conduct || "",
        r.rankInGrade,
        r.rankInSchool,
        Array.isArray(r.achievements) ? r.achievements.length : 0,
      ]),
    );
  };

  const exportStudentAcademicCsv = () => {
    downloadCsv(
      `hoc-sinh-nam-hoc-${academicYear}.csv`,
      ["Mã HS", "Họ tên", "Lớp", "GPA", "Hạnh kiểm"],
      filteredStudentRows.map((r) => [r.studentCode, r.fullName, r.className, r.gpa ?? "", r.conduct || ""]),
    );
  };

  const exportTeacherAcademicCsv = () => {
    downloadCsv(
      `giao-vien-nam-hoc-${academicYear}.csv`,
      ["Giáo viên", "Mã GV", "Lớp", "Mã môn", "Thứ", "Tiết"],
      filteredTeacherRows.map((r) => [r.teacherName, r.teacherCode, r.className, r.subjectCode, r.dayOfWeek, r.period]),
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-900">Báo cáo hợp nhất</h2>
        <p className="mt-1 text-gray-600">Một màn hình cho cả năm dương lịch và năm học.</p>
      </div>
      <Card hover={false}>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">Loại kỳ</label>
            <select
              value={periodType}
              onChange={(e) => setPeriodType(e.target.value as "calendar_year" | "academic_year")}
              className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            >
              <option value="calendar_year">Năm dương lịch</option>
              <option value="academic_year">Năm học</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
              {periodType === "calendar_year" ? "Năm" : "Năm học"}
            </label>
            <input
              value={periodType === "calendar_year" ? year : academicYear}
              onChange={(e) => {
                if (periodType === "calendar_year") setYear(e.target.value);
                else setAcademicYear(e.target.value);
              }}
              className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            />
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
          >
            <CalendarDays className="h-4 w-4" />
            Tải dữ liệu
          </button>
          {periodType === "calendar_year" ? (
            <button
              type="button"
              onClick={exportCalendarCsv}
              className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <Download className="h-4 w-4" />
              Xuất Excel (CSV)
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={exportStudentAcademicCsv}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                <Download className="h-4 w-4" />
                Xuất học sinh (CSV)
              </button>
              <button
                type="button"
                onClick={exportTeacherAcademicCsv}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                <Download className="h-4 w-4" />
                Xuất giáo viên (CSV)
              </button>
            </>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <div className="min-w-[220px]">
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">Lọc theo lớp</label>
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
          {periodType === "academic_year" ? (
            <div className="min-w-[260px]">
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">Lọc theo giáo viên</label>
              <select
                value={selectedTeacherId}
                onChange={(e) => setSelectedTeacherId(e.target.value)}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              >
                <option value="">Tất cả giáo viên</option>
                {teacherOptions.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.name} ({t.teacherCode})
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
      </Card>
      <div className="grid gap-4 md:grid-cols-3">
        <Card hover={false}>
          <p className="text-sm text-gray-600">Tổng học sinh hệ thống</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{overview?.totals.students ?? 0}</p>
        </Card>
        <Card hover={false}>
          <p className="text-sm text-gray-600">Tổng giáo viên hệ thống</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{overview?.totals.teachers ?? 0}</p>
        </Card>
        <Card hover={false}>
          <p className="text-sm text-gray-600">Tổng lớp hệ thống</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{overview?.totals.classes ?? 0}</p>
        </Card>
      </div>
      {overview ? (
        <Card hover={false}>
          <p className="text-sm text-gray-600">
            Kỳ báo cáo: <span className="font-mono text-gray-900">{overview.periodValue}</span> ({overview.range.startDate} → {overview.range.endDate})
          </p>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {Object.entries(overview.periodStats).map(([k, v]) => (
              <div key={k} className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
                <p className="text-xs uppercase tracking-wide text-gray-500">{periodStatKeyToVi(k)}</p>
                <p className="mt-1 text-lg font-bold text-gray-900">{v}</p>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
      {periodType === "calendar_year" ? (
      <Card hover={false} className="!p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead className="bg-gray-50">
              <tr className="text-xs uppercase tracking-wide text-gray-500">
                <th className="px-4 py-3">Học sinh</th>
                <th className="px-4 py-3">Lớp</th>
                <th className="px-4 py-3">Điểm TB năm</th>
                <th className="px-4 py-3">Xếp loại</th>
                <th className="px-4 py-3">Hạnh kiểm</th>
                <th className="px-4 py-3">Hạng khối</th>
                <th className="px-4 py-3">Hạng trường</th>
                <th className="px-4 py-3">Thành tích</th>
              </tr>
            </thead>
            <tbody>
              {filteredCalendarRows.map((r) => (
                <tr key={r.id} className="border-t border-gray-100 text-sm text-gray-700 align-top">
                  <td className="px-4 py-3">{r.studentName}</td>
                  <td className="px-4 py-3">{r.className}</td>
                  <td className="px-4 py-3">{r.avgYearScore}</td>
                  <td className="px-4 py-3">{r.classification}</td>
                  <td className="px-4 py-3">{r.conduct || "—"}</td>
                  <td className="px-4 py-3">{r.rankInGrade}</td>
                  <td className="px-4 py-3">{r.rankInSchool}</td>
                  <td className="px-4 py-3">
                    {Array.isArray(r.achievements) && r.achievements.length > 0 ? (
                      <>
                        <ul className="space-y-2">
                          {(expandedRows[r.id] ? r.achievements : r.achievements.slice(0, 2)).map((a) => (
                            <li
                              key={a.id}
                              className={`rounded-lg border px-2 py-1 text-xs ${
                                isTopAchievement(a) ? "border-amber-300 bg-amber-50 text-amber-900" : "border-gray-200 bg-white text-gray-700"
                              }`}
                            >
                              <div className="font-medium">{a.title}</div>
                              <div className="mt-1 flex flex-wrap items-center gap-1">
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${levelClass(a.level)}`}>
                                  {levelLabel(a.level)}
                                </span>
                                <span className="text-[10px] text-gray-500">{a.year}</span>
                                {a.reward ? <span className="text-[10px] font-medium text-gray-700">{a.reward}</span> : null}
                              </div>
                            </li>
                          ))}
                        </ul>
                        {r.achievements.length > 2 ? (
                          <button
                            type="button"
                            className="mt-2 text-xs font-medium text-primary hover:underline"
                            onClick={() => toggleExpanded(r.id)}
                          >
                            {expandedRows[r.id] ? "Thu gọn" : `Xem thêm (${r.achievements.length - 2})`}
                          </button>
                        ) : null}
                      </>
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card hover={false} className="!p-0 overflow-hidden">
            <div className="border-b border-gray-100 px-4 py-3 text-sm font-semibold text-gray-800">Học sinh theo năm học</div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[580px] text-left">
                <thead className="bg-gray-50">
                  <tr className="text-xs uppercase tracking-wide text-gray-500">
                    <th className="px-4 py-3">Mã HS</th>
                    <th className="px-4 py-3">Họ tên</th>
                    <th className="px-4 py-3">Lớp</th>
                    <th className="px-4 py-3">GPA</th>
                    <th className="px-4 py-3">Hạnh kiểm</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudentRows.map((r) => (
                    <tr
                      key={r.studentId}
                      className="cursor-pointer border-t border-gray-100 text-sm text-gray-700 hover:bg-gray-50"
                      onClick={() => setViewingStudent(r)}
                      title="Bấm để xem chi tiết học bạ năm học"
                    >
                      <td className="px-4 py-2 font-mono">{r.studentCode}</td>
                      <td className="px-4 py-2">{r.fullName}</td>
                      <td className="px-4 py-2">{r.className || "—"}</td>
                      <td className="px-4 py-2">{r.gpa ?? "—"}</td>
                      <td className="px-4 py-2">{r.conduct || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card hover={false} className="!p-0 overflow-hidden">
            <div className="border-b border-gray-100 px-4 py-3 text-sm font-semibold text-gray-800">Lịch dạy giáo viên theo năm học</div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[580px] text-left">
                <thead className="bg-gray-50">
                  <tr className="text-xs uppercase tracking-wide text-gray-500">
                    <th className="px-4 py-3">GV</th>
                    <th className="px-4 py-3">Mã GV</th>
                    <th className="px-4 py-3">Lớp</th>
                    <th className="px-4 py-3">Môn</th>
                    <th className="px-4 py-3">Thứ/Tiết</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTeacherRows.map((r) => (
                    <tr key={r.id} className="border-t border-gray-100 text-sm text-gray-700">
                      <td className="px-4 py-2">{r.teacherName}</td>
                      <td className="px-4 py-2 font-mono text-xs">{r.teacherCode}</td>
                      <td className="px-4 py-2">{r.className}</td>
                      <td className="px-4 py-2 font-mono">{r.subjectCode}</td>
                      <td className="px-4 py-2">T{r.dayOfWeek} - Tiết {r.period}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      <Modal
        isOpen={viewingStudent !== null}
        onClose={() => setViewingStudent(null)}
        title="Chi tiết học bạ năm học"
        size={detailModalSize}
      >
        {viewingStudent ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-end gap-2 rounded-xl border border-gray-100 bg-gray-50/60 p-2">
              <span className="text-xs text-gray-500">Kích thước hiển thị:</span>
              <button
                type="button"
                onClick={printStudentDetail}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100"
              >
                <Printer className="h-3.5 w-3.5" />
                In học bạ
              </button>
              <button
                type="button"
                onClick={() => setDetailModalSize("lg")}
                className={`rounded-lg px-2 py-1 text-xs font-medium ${
                  detailModalSize === "lg" ? "bg-primary/10 text-primary" : "bg-white text-gray-700 hover:bg-gray-100"
                }`}
              >
                Vừa
              </button>
              <button
                type="button"
                onClick={() => setDetailModalSize("xl")}
                className={`rounded-lg px-2 py-1 text-xs font-medium ${
                  detailModalSize === "xl" ? "bg-primary/10 text-primary" : "bg-white text-gray-700 hover:bg-gray-100"
                }`}
              >
                Rộng
              </button>
              <button
                type="button"
                onClick={() => setDetailModalSize("full")}
                className={`rounded-lg px-2 py-1 text-xs font-medium ${
                  detailModalSize === "full" ? "bg-primary/10 text-primary" : "bg-white text-gray-700 hover:bg-gray-100"
                }`}
              >
                Toàn màn hình
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-gray-500">Mã học sinh</p>
                <p className="font-mono text-sm font-semibold text-gray-900">{viewingStudent.studentCode}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Họ tên</p>
                <p className="text-sm font-semibold text-gray-900">{viewingStudent.fullName}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Lớp</p>
                <p className="text-sm font-medium text-gray-900">{viewingStudent.className || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">GPA / Hạnh kiểm</p>
                <p className="text-sm font-medium text-gray-900">
                  {viewingStudent.gpa ?? "—"} / {viewingStudent.conduct || "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Số ngày vắng</p>
                <p className="text-sm font-medium text-gray-900">{viewingStudent.absenceCount ?? 0}</p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">Điểm theo môn (snapshot)</p>
              <div className="overflow-x-auto rounded-xl border border-gray-100">
                <table className="w-full min-w-[420px] text-left">
                  <thead className="bg-gray-50">
                    <tr className="text-xs uppercase tracking-wide text-gray-500">
                      <th className="px-3 py-2">Môn</th>
                      <th className="px-3 py-2">Điểm</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(viewingStudent.subjectScores || {}).length > 0 ? (
                      Object.entries(viewingStudent.subjectScores || {}).map(([subject, score]) => (
                        <tr key={subject} className="border-t border-gray-100 text-sm text-gray-700">
                          <td className="px-3 py-2">{subject}</td>
                          <td className="px-3 py-2">{String(score)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr className="border-t border-gray-100 text-sm text-gray-500">
                        <td className="px-3 py-2" colSpan={2}>
                          Chưa có dữ liệu điểm theo môn.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">
                Điểm chi tiết nhất theo từng môn (miệng/15p/giữa kỳ/cuối kỳ/hành vi)
              </p>
              <div className="overflow-x-auto rounded-xl border border-gray-100">
                <table className="w-full min-w-[860px] text-left">
                  <thead className="bg-gray-50">
                    <tr className="text-xs uppercase tracking-wide text-gray-500">
                      <th className="px-3 py-2">Môn</th>
                      <th className="px-3 py-2">Học kỳ</th>
                      <th className="px-3 py-2">Điểm thường xuyên</th>
                      <th className="px-3 py-2">Điểm định kỳ</th>
                      <th className="px-3 py-2">Đánh giá hành vi</th>
                      <th className="px-3 py-2">TB có trọng số</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingGradeEntries ? (
                      <tr className="border-t border-gray-100 text-sm text-gray-500">
                        <td className="px-3 py-2" colSpan={6}>
                          Đang tải điểm chi tiết...
                        </td>
                      </tr>
                    ) : subjectScoreDetails.length > 0 ? (
                      subjectScoreDetails.map((g) => (
                        <tr key={g.subjectName} className="border-t border-gray-100 text-sm text-gray-700 align-top">
                          <td className="px-3 py-2 font-medium text-gray-900">{g.subjectName}</td>
                          <td className="px-3 py-2 text-xs text-gray-500">{Array.from(g.semesters).join(", ") || "—"}</td>
                          <td className="px-3 py-2">
                            {g.regular.length ? g.regular.map((x, idx) => (
                              <span key={`${g.subjectName}-r-${idx}`} className="mr-1 inline-flex rounded bg-sky-50 px-2 py-0.5 text-xs text-sky-800">
                                {scoreTypeToVi(x.type)}: {x.value}
                              </span>
                            )) : <span className="text-xs text-gray-400">—</span>}
                          </td>
                          <td className="px-3 py-2">
                            {g.periodic.length ? g.periodic.map((x, idx) => (
                              <span key={`${g.subjectName}-p-${idx}`} className="mr-1 inline-flex rounded bg-violet-50 px-2 py-0.5 text-xs text-violet-800">
                                {scoreTypeToVi(x.type)}: {x.value}
                              </span>
                            )) : <span className="text-xs text-gray-400">—</span>}
                          </td>
                          <td className="px-3 py-2">
                            {g.behavior.length ? g.behavior.map((x, idx) => (
                              <span key={`${g.subjectName}-b-${idx}`} className="mr-1 inline-flex rounded bg-amber-50 px-2 py-0.5 text-xs text-amber-800">
                                {scoreTypeToVi(x.type)}: {x.value}
                              </span>
                            )) : <span className="text-xs text-gray-400">—</span>}
                          </td>
                          <td className="px-3 py-2 font-semibold">{g.weightedAvg ?? "—"}</td>
                        </tr>
                      ))
                    ) : (
                      <tr className="border-t border-gray-100 text-sm text-gray-500">
                        <td className="px-3 py-2" colSpan={6}>
                          Chưa có dữ liệu điểm chi tiết cho học sinh trong năm học này.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {gradeEntries.length > 0 ? (
                <p className="mt-2 text-xs text-gray-500">
                  Tổng bản ghi điểm chi tiết: <span className="font-medium text-gray-700">{gradeEntries.length}</span>
                </p>
              ) : null}
            </div>

            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">Chi tiết theo học kỳ</p>
              <div className="space-y-3">
                {semesterScoreGroups.length > 0 ? (
                  semesterScoreGroups.map(([sem, entries]) => (
                    <div key={sem} className="rounded-xl border border-gray-100">
                      <div className="border-b border-gray-100 bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-800">{sem}</div>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[680px] text-left">
                          <thead className="bg-white">
                            <tr className="text-xs uppercase tracking-wide text-gray-500">
                              <th className="px-3 py-2">Môn</th>
                              <th className="px-3 py-2">Loại điểm</th>
                              <th className="px-3 py-2">Giá trị</th>
                              <th className="px-3 py-2">Ngày</th>
                              <th className="px-3 py-2">Người đánh giá</th>
                            </tr>
                          </thead>
                          <tbody>
                            {entries.map((e) => (
                              <tr key={e.id} className="border-t border-gray-100 text-sm text-gray-700">
                                <td className="px-3 py-2">{e.subjectName || "Đánh giá chung"}</td>
                                <td className="px-3 py-2">{scoreTypeToVi(e.scoreType)}</td>
                                <td className="px-3 py-2 font-semibold">{e.scoreValue}</td>
                                <td className="px-3 py-2">{e.evaluatedAt}</td>
                                <td className="px-3 py-2">{e.evaluatorName || "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-xl border border-gray-100 bg-gray-50/60 px-3 py-3 text-sm text-gray-500">
                    Chưa có dữ liệu điểm theo học kỳ.
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-gray-100 bg-gray-50/60 p-3 text-sm text-gray-700">
              <p>
                <span className="font-medium">8 tuần:</span> {viewingStudent.achievement8Week || "—"}
              </p>
              <p>
                <span className="font-medium">Giữa kỳ:</span> {viewingStudent.achievementMidterm || "—"}
              </p>
              <p>
                <span className="font-medium">Cuối năm:</span> {viewingStudent.achievementFinal || "—"}
              </p>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">
                Thành tích cá nhân (thi cấp trường/huyện/tỉnh/quốc gia)
              </p>
              <div className="mb-3 grid gap-2 sm:grid-cols-4">
                <div className="rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs text-gray-600">
                  Trường: <span className="font-semibold text-gray-900">{achievementCounts.SCHOOL}</span>
                </div>
                <div className="rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs text-gray-600">
                  Huyện: <span className="font-semibold text-gray-900">{achievementCounts.DISTRICT}</span>
                </div>
                <div className="rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs text-gray-600">
                  Tỉnh: <span className="font-semibold text-gray-900">{achievementCounts.PROVINCE}</span>
                </div>
                <div className="rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs text-gray-600">
                  Quốc gia: <span className="font-semibold text-gray-900">{achievementCounts.NATIONAL}</span>
                </div>
              </div>
              <div className="overflow-x-auto rounded-xl border border-gray-100">
                <table className="w-full min-w-[680px] text-left">
                  <thead className="bg-gray-50">
                    <tr className="text-xs uppercase tracking-wide text-gray-500">
                      <th className="px-3 py-2">Nội dung thành tích</th>
                      <th className="px-3 py-2">Cấp</th>
                      <th className="px-3 py-2">Loại</th>
                      <th className="px-3 py-2">Giải/Thưởng</th>
                      <th className="px-3 py-2">Năm</th>
                      <th className="px-3 py-2">Tổ chức</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingAchievements ? (
                      <tr className="border-t border-gray-100 text-sm text-gray-500">
                        <td className="px-3 py-2" colSpan={6}>
                          Đang tải thành tích...
                        </td>
                      </tr>
                    ) : studentAchievements.length > 0 ? (
                      studentAchievements.map((a) => (
                        <tr key={a.id} className="border-t border-gray-100 text-sm text-gray-700">
                          <td className="px-3 py-2">
                            <p className="font-medium text-gray-900">{a.title}</p>
                            {a.description ? <p className="mt-0.5 text-xs text-gray-500">{a.description}</p> : null}
                          </td>
                          <td className="px-3 py-2">
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${levelClass(a.level)}`}>{levelLabel(a.level)}</span>
                          </td>
                          <td className="px-3 py-2 text-xs">{achievementTypeToVi(a.type)}</td>
                          <td className="px-3 py-2">{a.reward || "—"}</td>
                          <td className="px-3 py-2">{a.year}</td>
                          <td className="px-3 py-2">{a.organization || "—"}</td>
                        </tr>
                      ))
                    ) : (
                      <tr className="border-t border-gray-100 text-sm text-gray-500">
                        <td className="px-3 py-2" colSpan={6}>
                          Học sinh chưa có thành tích cá nhân trong kỳ đang xem.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
