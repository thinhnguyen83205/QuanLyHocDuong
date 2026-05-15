import { useState, useEffect, useCallback, useMemo } from "react";
import { motion } from "framer-motion";
import { Calendar, Plus, History, ChevronLeft, ChevronRight } from "lucide-react";
import axios from "axios";
import { api } from "../../lib/api";
import { alertApiError } from "../../lib/httpError";
import Modal from "../components/Modal";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";

interface ScheduleItem {
  id: number;
  class: string;
  subject: string;
  teacher: string;
  dayOfWeek: number;
  period: number;
  room: string;
  effectiveFrom: string;
  effectiveTo: string | null;
}

interface StudentTimetableItem {
  id: number;
  subject: string;
  teacher: string;
  classroom: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

interface SubjectOption {
  id: number;
  name: string;
  grade: number | null;
  teacherName: string;
}

interface ClassListRow {
  name: string;
  grade: number;
  room: string;
}

interface ScheduleHistoryRow {
  id: number;
  createdAt: string;
  action: string;
  scheduleId: number;
  actorEmail: string;
  actorUserId: number | null;
  className: string;
  subjectName: string;
  teacherName: string;
  dayOfWeek: number;
  period: number;
  room: string;
  detail: unknown;
}

type HistoryScope = "filter" | "all";

type RoomKind = "in_class" | "practice";

function inferGradeFromClassName(className: string): number | null {
  const m = /^(\d{2})/.exec(String(className || "").trim());
  if (!m) return null;
  const n = parseInt(m[1], 10);
  if (n >= 10 && n <= 12) return n;
  return null;
}

function subjectsForClassGrade(all: SubjectOption[], grade: number | null): SubjectOption[] {
  if (grade == null || !Number.isFinite(grade)) {
    return [...all].sort((a, b) => a.name.localeCompare(b.name, "vi"));
  }
  const filtered = all.filter((s) => s.grade == null || s.grade === grade);
  const list = filtered.length > 0 ? filtered : all;
  return [...list].sort((a, b) => a.name.localeCompare(b.name, "vi"));
}

/** Tên môn duy nhất theo thứ tự hiển thị (nhiều bản ghi Subject cùng tên → một dòng trong dropdown). */
function uniqueSubjectNamesInOrder(rows: SubjectOption[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of rows) {
    const n = String(s.name || "").trim();
    if (!n || seen.has(n)) continue;
    seen.add(n);
    out.push(n);
  }
  return out;
}

/** Giáo viên được gán với môn (theo bản ghi Subject trong DB). */
function teacherNamesForSubjectName(
  subjectName: string,
  allSubjects: SubjectOption[],
  allTeacherNames: string[],
): string[] {
  const name = String(subjectName || "").trim();
  if (!name) return [];
  const fromSubjects = new Set<string>();
  for (const s of allSubjects) {
    if (s.name === name && s.teacherName) {
      const t = s.teacherName.trim();
      if (t) fromSubjects.add(t);
    }
  }
  const roster = allTeacherNames;
  const inRoster = [...fromSubjects]
    .filter((t) => roster.includes(t))
    .sort((a, b) => a.localeCompare(b, "vi"));
  if (inRoster.length > 0) return inRoster;
  return [...fromSubjects].sort((a, b) => a.localeCompare(b, "vi"));
}

function defaultTeacherForSubject(
  subjectName: string,
  allSubjects: SubjectOption[],
  allTeacherNames: string[],
): string {
  const list = teacherNamesForSubjectName(subjectName, allSubjects, allTeacherNames);
  if (list.length === 1) return list[0];
  if (list.length > 1) {
    const primary = allSubjects.find((s) => s.name === subjectName)?.teacherName?.trim();
    if (primary && list.includes(primary)) return primary;
    return list[0];
  }
  const primary = allSubjects.find((s) => s.name === subjectName);
  if (primary?.teacherName && allTeacherNames.includes(primary.teacherName)) return primary.teacherName;
  return allTeacherNames[0] || "";
}

function resolveRoomForSubmit(args: {
  roomKind: RoomKind;
  className: string;
  homeroomRoom: string;
  practiceRoomText: string;
}): string {
  if (args.roomKind === "practice") {
    return String(args.practiceRoomText || "").trim();
  }
  const hr = String(args.homeroomRoom || "").trim();
  if (hr) return hr;
  return `Tại lớp ${args.className}`.trim();
}

function inferRoomKindFromStored(room: string, homeroomRoom: string): RoomKind {
  const r = String(room || "").trim();
  const h = String(homeroomRoom || "").trim();
  if (!r) return "in_class";
  if (h && r === h) return "in_class";
  if (r.startsWith("Tại lớp")) return "in_class";
  return "practice";
}

/** Ngày theo lịch máy người dùng (YYYY-MM-DD), khớp tham số `asOf` API. */
function todayYmdLocal(): string {
  const t = new Date();
  const y = t.getFullYear();
  const m = String(t.getMonth() + 1).padStart(2, "0");
  const d = String(t.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatYmdToVi(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || "").trim());
  if (!m) return ymd;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function addDaysToYmd(ymd: string, deltaDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || "").trim());
  if (!m) return todayYmdLocal();
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${day}`;
}

const LS_SCHEDULE_EF = "scheduleToolbarEffectiveFrom";
const LS_SCHEDULE_ET = "scheduleToolbarEffectiveTo";

function readToolbarEffectiveDefaults(): { from: string; to: string } {
  try {
    const fromRaw = localStorage.getItem(LS_SCHEDULE_EF);
    const toRaw = localStorage.getItem(LS_SCHEDULE_ET);
    const from =
      fromRaw && /^\d{4}-\d{2}-\d{2}$/.test(fromRaw.trim()) ? fromRaw.trim() : todayYmdLocal();
    let to = "";
    if (toRaw && /^\d{4}-\d{2}-\d{2}$/.test(toRaw.trim())) to = toRaw.trim();
    return { from, to };
  } catch {
    return { from: todayYmdLocal(), to: "" };
  }
}

const periods = [
  { number: 1, time: "07:00 - 07:45" },
  { number: 2, time: "07:50 - 08:35" },
  { number: 3, time: "08:45 - 09:30" },
  { number: 4, time: "09:35 - 10:20" },
  { number: 5, time: "10:25 - 11:10" },
  { number: 6, time: "14:00 - 14:45" },
  { number: 7, time: "14:50 - 15:35" },
  { number: 8, time: "15:45 - 16:30" },
  { number: 9, time: "16:35 - 17:20" },
];

const Schedule = () => {
  const [userRole, setUserRole] = useState<string>(() => (localStorage.getItem("userRole") || "").toUpperCase());
  const [classNames, setClassNames] = useState<string[]>([]);
  const [classesMeta, setClassesMeta] = useState<ClassListRow[]>([]);
  const [teacherNames, setTeacherNames] = useState<string[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);

  const [selectedClass, setSelectedClass] = useState("");
  const [viewMode, setViewMode] = useState<"class" | "teacher">("class");
  const [selectedTeacher, setSelectedTeacher] = useState("");
  const [scheduleData, setScheduleData] = useState<ScheduleItem[]>([]);
  const [studentRows, setStudentRows] = useState<StudentTimetableItem[]>([]);
  const [studentError, setStudentError] = useState("");
  const [loading, setLoading] = useState(true);
  const [historyRows, setHistoryRows] = useState<ScheduleHistoryRow[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyScope, setHistoryScope] = useState<HistoryScope>("filter");
  const [scheduleAsOf, setScheduleAsOf] = useState<string>(() => todayYmdLocal());
  const [toolbarEffectiveFrom, setToolbarEffectiveFrom] = useState(() => readToolbarEffectiveDefaults().from);
  const [toolbarEffectiveTo, setToolbarEffectiveTo] = useState(() => readToolbarEffectiveDefaults().to);
  const [toolbarDefaultsSaved, setToolbarDefaultsSaved] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [addForm, setAddForm] = useState({
    className: "",
    subjectName: "",
    teacherName: "",
    dayOfWeek: 1,
    period: 1,
    roomKind: "in_class" as RoomKind,
    practiceRoomText: "",
  });

  const isStudent = userRole === "STUDENT";

  useEffect(() => {
    setUserRole((localStorage.getItem("userRole") || "").toUpperCase());
  }, []);

  const dayLabel = (day: number) => {
    if (day === 7) return "Chủ nhật";
    return `Thứ ${day + 1}`;
  };

  const loadMeta = useCallback(async () => {
    if (isStudent) return;
    try {
      const [cRes, clsRes, tRes, sRes] = await Promise.all([
        api.get<string[]>("meta/class-names"),
        api.get<ClassListRow[]>("classes").catch(() => ({ data: [] as ClassListRow[] })),
        api.get<{ name: string }[]>("teachers"),
        api.get<SubjectOption[]>("subjects"),
      ]);
      const cn = Array.isArray(cRes.data) ? cRes.data : [];
      const clsRows = Array.isArray(clsRes.data) ? clsRes.data : [];
      const tn = Array.isArray(tRes.data) ? tRes.data.map((x) => x.name).filter(Boolean) : [];
      const subjRows = Array.isArray(sRes.data) ? sRes.data : [];
      const sn: SubjectOption[] = subjRows
        .filter((x) => x && typeof x.name === "string" && x.name.trim())
        .map((x) => ({
          id: typeof x.id === "number" ? x.id : Number(x.id) || 0,
          name: String(x.name).trim(),
          grade: (() => {
            const raw = (x as { grade?: unknown }).grade;
            if (raw == null || raw === "") return null;
            const n = Number(raw);
            return Number.isFinite(n) ? n : null;
          })(),
          teacherName: typeof x.teacherName === "string" ? x.teacherName.trim() : "",
        }));
      setClassNames(cn);
      setClassesMeta(clsRows);
      setTeacherNames(tn);
      setSubjects(sn);
      setSelectedClass((prev) => (prev && cn.includes(prev) ? prev : cn[0] || ""));
      setSelectedTeacher((prev) => (prev && tn.includes(prev) ? prev : tn[0] || ""));
      const firstClass = cn[0] || "";
      const g =
        clsRows.find((c) => c.name === firstClass)?.grade ?? inferGradeFromClassName(firstClass);
      const pickable = subjectsForClassGrade(sn, g);
      const sub0 = pickable[0]?.name || sn[0]?.name || "";
      const teach0 = defaultTeacherForSubject(sub0, sn, tn);
      setAddForm((f) => ({
        ...f,
        className: firstClass,
        subjectName: sub0,
        teacherName: teach0,
      }));
    } catch {
      setClassNames([]);
      setClassesMeta([]);
      setTeacherNames([]);
      setSubjects([]);
    }
  }, [isStudent]);

  useEffect(() => {
    if (!isStudent) {
      loadMeta();
    }
  }, [loadMeta]);

  const fetchSchedule = useCallback(async () => {
    setLoading(true);
    setStudentError("");
    try {
      if (isStudent) {
        const { data } = await api.get<StudentTimetableItem[]>("timetable/student", {
          params: { asOf: scheduleAsOf },
        });
        const rows = Array.isArray(data) ? data : [];
        rows.sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime));
        setStudentRows(rows);
        setScheduleData([]);
        return;
      }
      if (viewMode === "class") {
        if (!selectedClass) {
          setScheduleData([]);
          return;
        }
        const { data } = await api.get<ScheduleItem[]>("schedule", {
          params: { className: selectedClass, asOf: scheduleAsOf },
        });
        setScheduleData(Array.isArray(data) ? data : []);
      } else {
        if (!selectedTeacher) {
          setScheduleData([]);
          return;
        }
        const { data } = await api.get<ScheduleItem[]>("schedule", {
          params: { teacherName: selectedTeacher, asOf: scheduleAsOf },
        });
        setScheduleData(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      if (isStudent && axios.isAxiosError(err)) {
        const msg = (err.response?.data as { error?: string } | undefined)?.error;
        setStudentError(msg || "Không tải được thời khóa biểu. Vui lòng đăng nhập lại.");
      }
      setScheduleData([]);
      setStudentRows([]);
    } finally {
      setLoading(false);
    }
  }, [isStudent, viewMode, selectedClass, selectedTeacher, scheduleAsOf]);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  const fetchHistory = useCallback(async () => {
    if (isStudent) return;
    setHistoryLoading(true);
    try {
      const params: Record<string, string | number> = { limit: 120 };
      if (historyScope === "filter") {
        if (viewMode === "class" && selectedClass) params.className = selectedClass;
        if (viewMode === "teacher" && selectedTeacher) params.teacherName = selectedTeacher;
      }
      const { data } = await api.get<ScheduleHistoryRow[]>("schedule/history", { params });
      setHistoryRows(Array.isArray(data) ? data : []);
    } catch {
      setHistoryRows([]);
    } finally {
      setHistoryLoading(false);
    }
  }, [isStudent, historyScope, viewMode, selectedClass, selectedTeacher]);

  useEffect(() => {
    if (!isStudent) {
      void fetchHistory();
    }
  }, [isStudent, fetchHistory]);

  const daysOfWeek = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

  const getScheduleForSlot = (dayOfWeek: number, period: number) => {
    if (viewMode === "class") {
      return scheduleData.find(
        (item) => item.class === selectedClass && item.dayOfWeek === dayOfWeek && item.period === period
      );
    }
    return scheduleData.find(
      (item) =>
        item.teacher === selectedTeacher && item.dayOfWeek === dayOfWeek && item.period === period
    );
  };

  const classByName = useMemo(() => {
    const m: Record<string, ClassListRow> = {};
    for (const c of classesMeta) {
      m[c.name] = c;
    }
    return m;
  }, [classesMeta]);

  const effectiveClassName = useMemo(() => {
    if (viewMode !== "class") return addForm.className;
    if (editingId != null) return addForm.className;
    return selectedClass || addForm.className;
  }, [viewMode, editingId, selectedClass, addForm.className]);

  const addFormSubjectOptions = useMemo(() => {
    const g =
      classByName[effectiveClassName]?.grade ?? inferGradeFromClassName(effectiveClassName);
    return subjectsForClassGrade(subjects, g);
  }, [effectiveClassName, classByName, subjects]);

  const openAddFromCell = useCallback(
    (dayOfWeek: number, periodNum: number) => {
      setEditingId(null);
      const cn =
        viewMode === "class" ? selectedClass || classNames[0] || "" : classNames[0] || "";
      const g = classByName[cn]?.grade ?? inferGradeFromClassName(cn);
      const pick = subjectsForClassGrade(subjects, g);
      const sub0 = pick[0]?.name || subjects[0]?.name || "";
      const tn = defaultTeacherForSubject(sub0, subjects, teacherNames);
      setToolbarEffectiveFrom(scheduleAsOf);
      setToolbarEffectiveTo("");
      setAddForm({
        className: cn,
        subjectName: sub0,
        teacherName: tn,
        dayOfWeek,
        period: periodNum,
        roomKind: "in_class",
        practiceRoomText: "",
      });
      setAddOpen(true);
    },
    [viewMode, selectedClass, classNames, classByName, subjects, teacherNames, scheduleAsOf],
  );

  const addFormSubjectSelectList = useMemo(() => {
    const base = addFormSubjectOptions;
    if (!addForm.subjectName) return base;
    if (base.some((s) => s.name === addForm.subjectName)) return base;
    return [{ id: 0, name: addForm.subjectName, grade: null as number | null, teacherName: "" }, ...base];
  }, [addFormSubjectOptions, addForm.subjectName]);

  const subjectNameChoices = useMemo(() => {
    const base = uniqueSubjectNamesInOrder(addFormSubjectSelectList);
    const cur = addForm.subjectName.trim();
    if (cur && !base.includes(cur)) return [cur, ...base];
    return base;
  }, [addFormSubjectSelectList, addForm.subjectName]);

  const teachersForSelectedSubject = useMemo(
    () => teacherNamesForSubjectName(addForm.subjectName, subjects, teacherNames),
    [addForm.subjectName, subjects, teacherNames],
  );

  useEffect(() => {
    if (!addOpen) return;
    const list = teacherNamesForSubjectName(addForm.subjectName, subjects, teacherNames);
    if (list.length === 0) return;
    setAddForm((f) => {
      if (list.includes(f.teacherName)) return f;
      return {
        ...f,
        teacherName: defaultTeacherForSubject(f.subjectName, subjects, teacherNames),
      };
    });
  }, [addOpen, addForm.subjectName, subjects, teacherNames]);

  const subjectColors: Record<string, string> = {
    Toán: "bg-blue-100 text-blue-700 border-blue-200",
    Văn: "bg-pink-100 text-pink-700 border-pink-200",
    "Tiếng Anh": "bg-green-100 text-green-700 border-green-200",
    "Vật lý": "bg-purple-100 text-purple-700 border-purple-200",
    "Hóa học": "bg-orange-100 text-orange-700 border-orange-200",
    "Sinh học": "bg-teal-100 text-teal-700 border-teal-200",
    "Lịch sử": "bg-yellow-100 text-yellow-700 border-yellow-200",
    "Địa lý": "bg-indigo-100 text-indigo-700 border-indigo-200",
    GDCD: "bg-gray-100 text-gray-700 border-gray-200",
    "Tin học": "bg-cyan-100 text-cyan-700 border-cyan-200",
    "Thể dục": "bg-red-100 text-red-700 border-red-200",
  };

  const slotsUsed = new Set(scheduleData.map((r) => `${r.dayOfWeek}-${r.period}`)).size;
  const emptySlots = Math.max(0, periods.length * daysOfWeek.length - slotsUsed);

  const handleAddSchedule = async () => {
    const editingSlotId = editingId;
    const classNameSubmitted =
      viewMode !== "class"
        ? addForm.className
        : editingSlotId != null
          ? addForm.className
          : selectedClass || addForm.className;
    const homeroom = classByName[classNameSubmitted]?.room || "";
    const roomResolved = resolveRoomForSubmit({
      roomKind: addForm.roomKind,
      className: classNameSubmitted,
      homeroomRoom: homeroom,
      practiceRoomText: addForm.practiceRoomText,
    });
    if (addForm.roomKind === "practice" && !roomResolved) {
      window.alert("Nhập phòng thực hành.");
      return;
    }
    const effFrom = String(toolbarEffectiveFrom || "").trim();
    if (!effFrom) {
      window.alert("Chọn ngày bắt đầu hiệu lực ở thanh phía trên lưới TKB.");
      return;
    }
    const effToRaw = String(toolbarEffectiveTo || "").trim();
    try {
      if (editingSlotId != null) {
        await api.patch(`schedule/${editingSlotId}`, {
          className: classNameSubmitted,
          subjectName: addForm.subjectName,
          teacherName: addForm.teacherName,
          dayOfWeek: addForm.dayOfWeek,
          period: addForm.period,
          room: roomResolved || undefined,
          effectiveFrom: effFrom,
          effectiveTo: effToRaw === "" ? null : effToRaw,
        });
      } else {
        await api.post("schedule", {
          className: classNameSubmitted,
          subjectName: addForm.subjectName,
          teacherName: addForm.teacherName,
          dayOfWeek: addForm.dayOfWeek,
          period: addForm.period,
          room: roomResolved || undefined,
          effectiveFrom: effFrom,
          effectiveTo: effToRaw === "" ? null : effToRaw,
        });
      }
      setEditingId(null);
      const g =
        classByName[classNameSubmitted]?.grade ??
        inferGradeFromClassName(classNameSubmitted);
      const pick = subjectsForClassGrade(subjects, g);
      const sub0 = pick[0]?.name || subjects[0]?.name || "";
      const tn = defaultTeacherForSubject(sub0, subjects, teacherNames);
      setAddForm({
        className: viewMode === "class" ? selectedClass || classNameSubmitted : classNameSubmitted,
        subjectName: sub0,
        teacherName: tn,
        dayOfWeek: 1,
        period: 1,
        roomKind: "in_class",
        practiceRoomText: "",
      });
      setAddOpen(false);
      await fetchSchedule();
      await loadMeta();
      await fetchHistory();
    } catch (err) {
      alertApiError(
        err,
        editingSlotId != null
          ? "Không cập nhật được — kiểm tra trùng lịch hoặc môn/GV."
          : "Không thêm được — kiểm tra trùng lịch hoặc môn/GV.",
        editingSlotId != null ? "Cập nhật tiết" : "Thêm tiết",
      );
    }
  };

  const formatHistoryAt = (iso: string) => {
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return iso;
      return d.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
  };
  const historyActionVi = (a: string) => (a === "CREATE" ? "Thêm" : a === "UPDATE" ? "Sửa" : a);

  const persistToolbarDefaults = useCallback(() => {
    try {
      localStorage.setItem(LS_SCHEDULE_EF, toolbarEffectiveFrom);
      localStorage.setItem(LS_SCHEDULE_ET, toolbarEffectiveTo);
      setToolbarDefaultsSaved(true);
      window.setTimeout(() => setToolbarDefaultsSaved(false), 2800);
    } catch {
      window.alert("Không lưu được vào trình duyệt.");
    }
  }, [toolbarEffectiveFrom, toolbarEffectiveTo]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">Thời khóa biểu</h2>
          <p className="mt-1 text-gray-600">{loading ? "Đang tải…" : "Đã đồng bộ"}</p>
        </div>
      </div>

      {!isStudent ? (
        <Card hover={false}>
          <div className="flex flex-col flex-wrap items-start gap-6 md:flex-row md:items-center">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-gray-400" />
              <span className="text-sm text-gray-600">Xem theo:</span>
            </div>
            <div className="flex gap-2">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setViewMode("class")}
                className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
                  viewMode === "class" ? "bg-primary/10 text-primary" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                Lớp học
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setViewMode("teacher")}
                className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
                  viewMode === "teacher" ? "bg-primary/10 text-primary" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                Giáo viên
              </motion.button>
            </div>
            <div className="flex-1 min-w-[200px]" />
            {viewMode === "class" ? (
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="rounded-xl border border-gray-200 px-4 py-2 outline-none focus:ring-2 focus:ring-primary/25"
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
            ) : (
              <select
                value={selectedTeacher}
                onChange={(e) => setSelectedTeacher(e.target.value)}
                className="rounded-xl border border-gray-200 px-4 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              >
                {teacherNames.length === 0 ? (
                  <option value="">Chưa có giáo viên</option>
                ) : (
                  teacherNames.map((teacher) => (
                    <option key={teacher} value={teacher}>
                      {teacher}
                    </option>
                  ))
                )}
              </select>
            )}
            <div className="flex flex-col gap-1 min-w-[220px]">
              <span className="text-xs text-gray-500">Ngày xem TKB</span>
              <div className="flex items-stretch gap-1">
                <motion.button
                  type="button"
                  title="Lùi 1 tuần"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setScheduleAsOf((d) => addDaysToYmd(d, -7))}
                  className="shrink-0 rounded-xl border border-gray-200 px-2 flex items-center justify-center text-gray-600 hover:bg-gray-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                </motion.button>
                <input
                  type="date"
                  value={scheduleAsOf}
                  onChange={(e) => setScheduleAsOf(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-gray-200 px-2 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/25"
                />
                <motion.button
                  type="button"
                  title="Tiến 1 tuần"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setScheduleAsOf((d) => addDaysToYmd(d, 7))}
                  className="shrink-0 rounded-xl border border-gray-200 px-2 flex items-center justify-center text-gray-600 hover:bg-gray-50"
                >
                  <ChevronRight className="h-4 w-4" />
                </motion.button>
              </div>
              <button
                type="button"
                onClick={() => setScheduleAsOf(todayYmdLocal())}
                className="text-left text-xs font-medium text-primary hover:underline"
              >
                Về hôm nay
              </button>
            </div>
          </div>
        </Card>
      ) : (
        <div className="flex flex-col flex-wrap items-start gap-4 md:flex-row md:items-end">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            Chỉ xem TKB lớp bạn — dùng mũi tên hoặc ô ngày để xem tuần sau / trước.
          </div>
          <div className="flex flex-col gap-1 min-w-[220px]">
            <span className="text-xs text-gray-600">Ngày xem TKB</span>
            <div className="flex items-stretch gap-1">
              <motion.button
                type="button"
                title="Lùi 1 tuần"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setScheduleAsOf((d) => addDaysToYmd(d, -7))}
                className="shrink-0 rounded-xl border border-gray-200 bg-white px-2 flex items-center justify-center text-gray-600 hover:bg-gray-50"
              >
                <ChevronLeft className="h-4 w-4" />
              </motion.button>
              <input
                type="date"
                value={scheduleAsOf}
                onChange={(e) => setScheduleAsOf(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-2 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/25"
              />
              <motion.button
                type="button"
                title="Tiến 1 tuần"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setScheduleAsOf((d) => addDaysToYmd(d, 7))}
                className="shrink-0 rounded-xl border border-gray-200 bg-white px-2 flex items-center justify-center text-gray-600 hover:bg-gray-50"
              >
                <ChevronRight className="h-4 w-4" />
              </motion.button>
            </div>
            <button
              type="button"
              onClick={() => setScheduleAsOf(todayYmdLocal())}
              className="text-left text-xs font-medium text-primary hover:underline"
            >
              Về hôm nay
            </button>
          </div>
        </div>
      )}

      {!isStudent ? (
        <Card hover={false}>
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="max-w-xl">
              <h3 className="text-sm font-semibold text-gray-900">Khoảng hiệu lực khi thêm / sửa tiết</h3>
              <p className="mt-1 text-xs text-gray-600 leading-relaxed">
                Chọn ngày bắt đầu và kết thúc ở đây; mở ô trên lưới và bấm <strong>Lưu</strong> trong hộp thoại để ghi vào hệ thống.
                Đến đúng ngày, TKB hiển thị cho GV/HS theo dữ liệu đã lưu. Bấm <strong>Lưu mặc định</strong> để giữ khoảng này trên trình duyệt cho lần sau.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Hiệu lực từ</label>
                <input
                  type="date"
                  value={toolbarEffectiveFrom}
                  onChange={(e) => setToolbarEffectiveFrom(e.target.value)}
                  className="rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/25 w-full min-w-[160px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Đến <span className="font-normal text-gray-500">(trống = không giới hạn)</span>
                </label>
                <input
                  type="date"
                  value={toolbarEffectiveTo}
                  onChange={(e) => setToolbarEffectiveTo(e.target.value)}
                  className="rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/25 w-full min-w-[160px]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <MotionButton type="button" variant="primary" className="!py-2" onClick={persistToolbarDefaults}>
                  Lưu mặc định
                </MotionButton>
                {toolbarDefaultsSaved ? (
                  <span className="text-xs text-emerald-700">Đã lưu vào trình duyệt.</span>
                ) : null}
              </div>
            </div>
          </div>
        </Card>
      ) : null}

      {isStudent ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {studentRows.map((item) => (
            <Card key={item.id} hover={false}>
              <div className="mb-2 text-sm text-gray-500">{dayLabel(item.dayOfWeek)}</div>
              <div className="text-lg font-semibold text-gray-900">{item.subject}</div>
              <div className="mt-1 text-sm text-gray-600">Giáo viên: {item.teacher}</div>
              <div className="mt-1 text-sm text-gray-600">
                Thời gian: {item.startTime} - {item.endTime}
              </div>
              <div className="mt-1 text-sm text-gray-600">Phòng: {item.classroom || "—"}</div>
            </Card>
          ))}
          {!loading && studentRows.length === 0 ? (
            <Card hover={false}>
              <p className="text-sm text-gray-500">
                {studentError || "Chưa có thời khóa biểu cho lớp của bạn."}
              </p>
            </Card>
          ) : null}
        </div>
      ) : null}

      {!isStudent ? (
      <Card hover={false} className="!p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left">
            <thead>
              <tr className="bg-gradient-to-r from-primary to-indigo-600 text-primary-foreground">
                <th className="w-32 px-6 py-4 text-left text-sm font-semibold">Tiết</th>
                {daysOfWeek.map((day, index) => (
                  <th key={index} className="px-6 py-4 text-center text-sm font-semibold">
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {periods.map((period) => (
                <tr key={period.number} className="border-b border-gray-100 transition-colors hover:bg-gray-50/90">
                  <td className="border-r border-gray-100 bg-gray-50 px-6 py-4">
                    <div className="font-semibold text-gray-900">Tiết {period.number}</div>
                    <div className="mt-1 text-xs text-gray-500">{period.time}</div>
                  </td>
                  {daysOfWeek.map((_, dayIndex) => {
                    const scheduleItem = getScheduleForSlot(dayIndex + 1, period.number);
                    return (
                      <td key={dayIndex} className="px-3 py-3">
                        {scheduleItem ? (
                          <div
                            onClick={() => {
                              const hm = classByName[scheduleItem.class]?.room || "";
                              const rk = inferRoomKindFromStored(scheduleItem.room || "", hm);
                              setEditingId(scheduleItem.id);
                              setToolbarEffectiveFrom(scheduleItem.effectiveFrom || scheduleAsOf);
                              setToolbarEffectiveTo(scheduleItem.effectiveTo ?? "");
                              setAddForm({
                                className: scheduleItem.class,
                                subjectName: scheduleItem.subject,
                                teacherName: scheduleItem.teacher,
                                dayOfWeek: scheduleItem.dayOfWeek,
                                period: scheduleItem.period,
                                roomKind: rk,
                                practiceRoomText: rk === "practice" ? scheduleItem.room || "" : "",
                              });
                              setAddOpen(true);
                            }}
                            className={`rounded-xl border p-3 ${
                              subjectColors[scheduleItem.subject] || "border-gray-200 bg-gray-100 text-gray-700"
                            } cursor-pointer`}
                            title="Sửa tiết"
                          >
                            <div className="font-semibold text-sm mb-1">{scheduleItem.subject}</div>
                            <div className="text-xs opacity-80 truncate">
                              {viewMode === "class" ? scheduleItem.teacher : `Lớp ${scheduleItem.class}`}
                            </div>
                            <div className="text-xs opacity-70 mt-1">{scheduleItem.room || "—"}</div>
                            <div className="text-[10px] opacity-60 mt-0.5 leading-tight">
                              {scheduleItem.effectiveFrom
                                ? `${formatYmdToVi(scheduleItem.effectiveFrom)}${
                                    scheduleItem.effectiveTo
                                      ? ` → ${formatYmdToVi(scheduleItem.effectiveTo)}`
                                      : " → …"
                                  }`
                                : null}
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-xl border border-dashed border-gray-200 p-3 flex flex-col items-center justify-center gap-2 min-h-[92px] text-center">
                            <span className="text-xs text-gray-400">Trống</span>
                            <MotionButton
                              type="button"
                              variant="secondary"
                              className="!py-1.5 !px-3 text-xs font-medium"
                              onClick={(e) => {
                                e.stopPropagation();
                                openAddFromCell(dayIndex + 1, period.number);
                              }}
                            >
                              <Plus className="h-4 w-4 shrink-0" />
                              Thêm tiết
                            </MotionButton>
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      ) : null}

      {!isStudent ? (
        <Card hover={false}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <History className="h-5 w-5 text-gray-400 shrink-0" />
              <div>
                <h3 className="text-base font-semibold text-gray-900">Lịch sử chỉnh TKB</h3>
                <p className="text-xs text-gray-500">Thêm / sửa tiết (theo lớp hoặc GV).</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setHistoryScope("filter")}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  historyScope === "filter"
                    ? "bg-primary/10 text-primary"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                Theo lọc
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setHistoryScope("all")}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  historyScope === "all"
                    ? "bg-primary/10 text-primary"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                Tất cả
              </motion.button>
            </div>
          </div>
          <div className="mt-3 overflow-x-auto max-h-72 overflow-y-auto rounded-lg border border-gray-100">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="sticky top-0 z-[1] bg-gray-50 text-xs font-semibold text-gray-600">
                <tr>
                  <th className="px-3 py-2 whitespace-nowrap">Lúc</th>
                  <th className="px-3 py-2">Thao tác</th>
                  <th className="px-3 py-2">Lớp</th>
                  <th className="px-3 py-2">Môn</th>
                  <th className="px-3 py-2">GV</th>
                  <th className="px-3 py-2">Thứ</th>
                  <th className="px-3 py-2">Tiết</th>
                  <th className="px-3 py-2">Phòng</th>
                  <th className="px-3 py-2">Bởi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {historyLoading ? (
                  <tr>
                    <td colSpan={9} className="px-3 py-6 text-center text-gray-500">
                      Đang tải…
                    </td>
                  </tr>
                ) : historyRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-3 py-6 text-center text-gray-500">
                      Chưa có lịch sử.
                    </td>
                  </tr>
                ) : (
                  historyRows.map((h) => (
                    <tr key={h.id} className="hover:bg-gray-50/80">
                      <td className="px-3 py-2 whitespace-nowrap text-gray-600">{formatHistoryAt(h.createdAt)}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-flex rounded px-1.5 py-0.5 text-xs font-medium ${
                            h.action === "CREATE"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          {historyActionVi(h.action)}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-medium text-gray-900">{h.className}</td>
                      <td className="px-3 py-2">{h.subjectName}</td>
                      <td className="px-3 py-2">{h.teacherName}</td>
                      <td className="px-3 py-2">{dayLabel(h.dayOfWeek)}</td>
                      <td className="px-3 py-2">Tiết {h.period}</td>
                      <td className="px-3 py-2 text-gray-600">{h.room || "—"}</td>
                      <td className="px-3 py-2 text-xs text-gray-500 truncate max-w-[140px]" title={h.actorEmail}>
                        {h.actorEmail || "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {!isStudent ? (
      <div className="grid gap-6 md:grid-cols-3">
        <Card hover={false}>
          <p className="text-sm text-gray-600">Tiết (theo lọc)</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{slotsUsed}</p>
        </Card>
        <Card hover={false}>
          <p className="text-sm text-gray-600">Ô trống (ước lượng)</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{Math.max(0, emptySlots)}</p>
        </Card>
        <Card hover={false}>
          <p className="text-sm text-gray-600">Số môn</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{subjects.length}</p>
        </Card>
      </div>
      ) : null}

      {!isStudent ? (
      <Modal
        isOpen={addOpen}
        onClose={() => {
          setAddOpen(false);
          setEditingId(null);
        }}
        title={editingId != null ? "Sửa tiết" : "Thêm tiết"}
        size="md"
      >
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Lớp</label>
            {viewMode === "class" ? (
              <>
                <div className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-gray-900 font-medium">
                  {effectiveClassName ? `Lớp ${effectiveClassName}` : "—"}
                </div>
                <p className="mt-1 text-xs text-gray-500">Theo lớp đang chọn phía trên.</p>
              </>
            ) : (
              <select
                value={addForm.className}
                onChange={(e) => {
                  const newC = e.target.value;
                  const g = classByName[newC]?.grade ?? inferGradeFromClassName(newC);
                  const pick = subjectsForClassGrade(subjects, g);
                  const sub0 = pick[0]?.name || subjects[0]?.name || "";
                  const tn = defaultTeacherForSubject(sub0, subjects, teacherNames);
                  setAddForm({
                    ...addForm,
                    className: newC,
                    subjectName: sub0,
                    teacherName: tn,
                  });
                }}
                className="w-full px-3 py-2 border rounded-lg"
              >
                {classNames.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Môn học</label>
            {(() => {
              const g =
                classByName[effectiveClassName]?.grade ??
                inferGradeFromClassName(effectiveClassName);
              return g != null ? (
                <p className="text-xs text-gray-500 mb-1">Môn khối {g} và môn chung.</p>
              ) : null;
            })()}
            <select
              value={addForm.subjectName}
              onChange={(e) => {
                const name = e.target.value;
                const tn = defaultTeacherForSubject(name, subjects, teacherNames);
                setAddForm({ ...addForm, subjectName: name, teacherName: tn });
              }}
              className="w-full px-3 py-2 border rounded-lg"
            >
              {subjectNameChoices.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            {teachersForSelectedSubject.length > 1 ? (
              <p className="text-xs text-indigo-800 mt-1.5 rounded-md bg-indigo-50 px-2 py-1">
                {teachersForSelectedSubject.length} GV dạy môn này — chọn 1 bên dưới.
              </p>
            ) : null}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Giáo viên</label>
            {teachersForSelectedSubject.length === 0 ? (
              <>
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-2 py-1.5 mb-2">
                  Môn chưa gắn GV — chọn trong danh sách.
                </p>
                <select
                  value={addForm.teacherName}
                  onChange={(e) => setAddForm({ ...addForm, teacherName: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  {teacherNames.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </>
            ) : teachersForSelectedSubject.length === 1 ? (
              <>
                <div className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-gray-900 font-medium">
                  {teachersForSelectedSubject[0]}
                </div>
                <p className="mt-1 text-xs text-gray-500">Theo phân công môn.</p>
              </>
            ) : (
              <>
                <p className="text-xs text-gray-500 mb-1">Chọn 1 trong các GV được phân môn này.</p>
                <select
                  value={
                    teachersForSelectedSubject.includes(addForm.teacherName)
                      ? addForm.teacherName
                      : teachersForSelectedSubject[0]
                  }
                  onChange={(e) => setAddForm({ ...addForm, teacherName: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  {teachersForSelectedSubject.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Thứ</label>
              <div className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-gray-900 font-medium">
                {dayLabel(addForm.dayOfWeek)}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tiết</label>
              <div className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-gray-900 font-medium">
                Tiết {addForm.period}
                {(() => {
                  const p = periods.find((x) => x.number === addForm.period);
                  return p ? (
                    <span className="block text-xs font-normal text-gray-500 mt-0.5">{p.time}</span>
                  ) : null;
                })()}
              </div>
            </div>
          </div>
          <p className="text-xs text-gray-500 -mt-1">Theo ô đã bấm trên lưới.</p>
          <div className="rounded-lg border border-indigo-100 bg-indigo-50/60 px-3 py-2.5 text-xs text-gray-700">
            <span className="font-medium text-gray-900">Hiệu lực (thanh phía trên lưới): </span>
            {formatYmdToVi(toolbarEffectiveFrom)}
            {" — "}
            {toolbarEffectiveTo ? formatYmdToVi(toolbarEffectiveTo) : "không giới hạn"}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Phòng</label>
            <div className="space-y-2 rounded-lg border border-gray-200 p-3 bg-gray-50/80">
              <label className="flex cursor-pointer items-start gap-2 text-sm">
                <input
                  type="radio"
                  name="roomKind"
                  className="mt-1"
                  checked={addForm.roomKind === "in_class"}
                  onChange={() => setAddForm({ ...addForm, roomKind: "in_class" })}
                />
                <span>
                  <span className="font-medium text-gray-800">Tại lớp</span>
                  <span className="block text-xs text-gray-500">Phòng cố định của lớp (hoặc “Tại lớp …”).</span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2 text-sm">
                <input
                  type="radio"
                  name="roomKind"
                  className="mt-1"
                  checked={addForm.roomKind === "practice"}
                  onChange={() => setAddForm({ ...addForm, roomKind: "practice" })}
                />
                <span>
                  <span className="font-medium text-gray-800">Phòng thực hành</span>
                  <span className="block text-xs text-gray-500">Lab / thực hành — ghi tên hoặc mã phòng.</span>
                </span>
              </label>
              {addForm.roomKind === "practice" ? (
                <input
                  value={addForm.practiceRoomText}
                  onChange={(e) => setAddForm({ ...addForm, practiceRoomText: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg bg-white text-sm"
                  placeholder="VD: Lab 1, P.TH-02"
                />
              ) : null}
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <MotionButton
              type="button"
              variant="secondary"
              onClick={() => {
                setAddOpen(false);
                setEditingId(null);
              }}
            >
              Hủy
            </MotionButton>
            <MotionButton type="button" variant="primary" onClick={handleAddSchedule}>
              {editingId != null ? "Cập nhật" : "Lưu"}
            </MotionButton>
          </div>
        </div>
      </Modal>
      ) : null}
    </div>
  );
};

export default Schedule;
