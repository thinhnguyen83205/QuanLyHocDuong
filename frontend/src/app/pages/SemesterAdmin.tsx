import { useEffect, useMemo, useState } from "react";
import { api } from "../../lib/api";
import { alertApiError } from "../../lib/httpError";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";

type SemesterStatus = "DRAFT" | "ACTIVE" | "LOCKED" | "FINALIZED";

interface SemesterRow {
  id: number;
  name: "HK1" | "HK2";
  year: number;
  status: SemesterStatus;
}

interface SemesterResultRow {
  id: number;
  studentId: number;
  studentName: string;
  className: string;
  /** null = chưa có điểm môn (ví dụ chỉ có điểm hành vi) — chỉ xem trước / bản lưu TB=0 */
  avgScore: number | null;
  rankInClass: number;
  classification: string;
  conduct: string | null;
  /** true khi tính từ điểm chi tiết, chưa lưu snapshot DB (kỳ chưa tổng kết) */
  isPreview?: boolean;
}

interface GradeEntryRow {
  id: number;
  studentId: number;
  /** null = điểm hành vi / không gắn môn */
  subjectId: number | null;
  studentName: string;
  className: string;
  subjectName: string | null;
  scoreType: string;
  scoreValue: number;
  evaluatedAt: string;
  note: string | null;
  semesterName?: string | null;
  semesterYear?: number | null;
}

/** Rà soát: mỗi HS + môn + loại điểm chỉ giữ bản mới nhất (theo ngày đánh giá / id). */
function keepLatestEntryPerStudentSubjectType(rows: GradeEntryRow[]): GradeEntryRow[] {
  const map = new Map<string, GradeEntryRow>();
  for (const e of rows) {
    const sid = e.studentId;
    const subj = e.subjectId ?? -1;
    const key = `${sid}|${subj}|${e.scoreType}`;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, e);
      continue;
    }
    const tCur = e.evaluatedAt || "";
    const tPrev = prev.evaluatedAt || "";
    if (tCur > tPrev || (tCur === tPrev && e.id > prev.id)) {
      map.set(key, e);
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    const byName = a.studentName.localeCompare(b.studentName, "vi");
    if (byName !== 0) return byName;
    const bySub = (a.subjectName || "").localeCompare(b.subjectName || "", "vi");
    if (bySub !== 0) return bySub;
    return a.scoreType.localeCompare(b.scoreType);
  });
}

const scoreTypeLabelMap: Record<string, string> = {
  ORAL: "Vấn đáp (miệng)",
  QUIZ_15M: "Kiểm tra 15 phút",
  ASSIGNMENT: "Bài tập",
  DISCUSSION: "Thảo luận",
  PRESENTATION: "Thuyết trình",
  MIDTERM: "Giữa kỳ",
  FINAL: "Cuối kỳ",
  FINAL_EXAM: "Thi cuối kỳ",
  ATTITUDE: "Hành vi: Thái độ",
  TEAMWORK: "Hành vi: Làm việc nhóm",
  PROBLEM_SOLVING: "Hành vi: Giải quyết vấn đề",
};

function scoreTypeToVi(value: string) {
  return scoreTypeLabelMap[value] || value;
}

function statusToVi(status: SemesterStatus) {
  if (status === "DRAFT") return "Nháp (chưa mở nhập điểm)";
  if (status === "ACTIVE") return "Đang nhập điểm";
  if (status === "LOCKED") return "Đã khóa";
  return "Đã tổng kết";
}

function classificationToVi(code: string) {
  const c = String(code || "").toUpperCase();
  if (c === "EXCELLENT") return "Giỏi";
  if (c === "GOOD") return "Khá";
  if (c === "AVERAGE") return "Trung bình";
  if (c === "PASS") return "Đạt";
  if (c === "NEEDS_IMPROVEMENT") return "Cần cố gắng";
  return code || "—";
}

/** Gửi lên API: một năm (2025) hoặc năm học 2025-2026 → 2025 */
function parseSemesterYearInput(raw: string): number | null {
  const s = String(raw).trim();
  if (!s) return null;
  const range = /^(\d{4})\s*[-–/]\s*(\d{4})\s*$/.exec(s);
  if (range) {
    const a = Number(range[1]);
    const b = Number(range[2]);
    if (Number.isInteger(a) && Number.isInteger(b) && b === a + 1) return a;
    return null;
  }
  const n = Number(s);
  if (Number.isInteger(n) && n >= 2000 && n <= 2099) return n;
  return null;
}

function reviewDismissedStorageKey(semesterId: string) {
  return `qlhocduong.semesterReview.dismissed.${semesterId}`;
}

function readDismissedReviewIds(semesterId: string): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(reviewDismissedStorageKey(semesterId));
    if (!raw) return [];
    const p = JSON.parse(raw) as unknown;
    if (!Array.isArray(p)) return [];
    return p.filter((x): x is number => Number.isInteger(x));
  } catch {
    return [];
  }
}

function writeDismissedReviewIds(semesterId: string, ids: number[]) {
  try {
    localStorage.setItem(reviewDismissedStorageKey(semesterId), JSON.stringify(ids));
  } catch {
    /* ignore quota */
  }
}

export default function SemesterAdmin() {
  const [name, setName] = useState("HK1");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [semesterId, setSemesterId] = useState("");
  const [message, setMessage] = useState("");
  const [semesters, setSemesters] = useState<SemesterRow[]>([]);
  const [semesterResults, setSemesterResults] = useState<SemesterResultRow[]>([]);
  const [entries, setEntries] = useState<GradeEntryRow[]>([]);
  const [savingEntryId, setSavingEntryId] = useState<number | null>(null);
  const [entryEdits, setEntryEdits] = useState<Record<number, { scoreValue: string; note: string }>>({});
  const [entrySearch, setEntrySearch] = useState("");
  const [entryClass, setEntryClass] = useState("");
  const [entrySubject, setEntrySubject] = useState("");
  const [entryPage, setEntryPage] = useState(1);
  /** Dòng đã Lưu trong phiên rà soát — ẩn khỏi bảng (hàng đợi); lưu theo học kỳ trong localStorage */
  const [dismissedReviewIds, setDismissedReviewIds] = useState<number[]>([]);
  const pageSize = 15;

  const selectedSemester = useMemo(
    () => semesters.find((s) => String(s.id) === semesterId) || null,
    [semesters, semesterId],
  );

  const loadSemesters = async (): Promise<SemesterRow[]> => {
    try {
      const yFilter = parseSemesterYearInput(year);
      const { data } = await api.get<SemesterRow[]>("semester", {
        params: { year: yFilter ?? undefined },
      });
      const rows = Array.isArray(data) ? data : [];
      setSemesters(rows);
      if (!semesterId && rows.length) {
        const match = rows.find((r) => r.name === name) || rows[0];
        setSemesterId(String(match.id));
      }
      return rows;
    } catch {
      setSemesters([]);
      return [];
    }
  };

  const loadSemesterData = async (sid: string, semesterStatus?: SemesterStatus) => {
    if (!sid) {
      setSemesterResults([]);
      setEntries([]);
      setEntryEdits({});
      return;
    }
    const usePreview = semesterStatus !== "FINALIZED";
    const [entriesSettled, resultsSettled] = await Promise.allSettled([
      api.get<GradeEntryRow[]>("grades/entries", { params: { semesterId: Number(sid) } }),
      api.get<SemesterResultRow[]>("results/semester", {
        params: {
          semesterId: Number(sid),
          ...(usePreview ? { preview: "true" as const } : {}),
        },
      }),
    ]);

    if (entriesSettled.status === "fulfilled") {
      const raw = Array.isArray(entriesSettled.value.data) ? entriesSettled.value.data : [];
      const entryRows: GradeEntryRow[] = raw.map((e) => ({
        ...e,
        studentId: e.studentId ?? 0,
        subjectId: e.subjectId ?? null,
        evaluatedAt: e.evaluatedAt || "",
      }));
      setEntries(entryRows);
      setEntryEdits(
        Object.fromEntries(
          entryRows.map((e) => [
            e.id,
            {
              scoreValue: String(e.scoreValue),
              note: e.note || "",
            },
          ]),
        ),
      );
    } else {
      setEntries([]);
      setEntryEdits({});
      alertApiError(entriesSettled.reason, "Không tải được điểm chi tiết theo học kỳ.", "Điểm");
    }

    if (resultsSettled.status === "fulfilled") {
      const resultRows = Array.isArray(resultsSettled.value.data) ? resultsSettled.value.data : [];
      setSemesterResults(resultRows);
    } else {
      setSemesterResults([]);
      alertApiError(resultsSettled.reason, "Không tải được kết quả tổng hợp (xem trước hoặc bản đã tổng kết).", "Kết quả kỳ");
    }
  };

  useEffect(() => {
    void loadSemesters();
  }, [year]);

  useEffect(() => {
    if (!semesterId) {
      setDismissedReviewIds([]);
      return;
    }
    setDismissedReviewIds(readDismissedReviewIds(semesterId));
  }, [semesterId]);

  useEffect(() => {
    if (!semesterId) {
      setEntries([]);
      setSemesterResults([]);
      return;
    }
    setEntries([]);
    setSemesterResults([]);
  }, [semesterId]);

  useEffect(() => {
    const sem = semesters.find((s) => String(s.id) === semesterId);
    void loadSemesterData(semesterId, sem?.status);
  }, [semesterId, semesters]);

  useEffect(() => {
    const found = semesters.find((s) => s.name === name);
    if (found) setSemesterId(String(found.id));
  }, [name, semesters]);

  const createSemester = async () => {
    const y = parseSemesterYearInput(year);
    if (y == null) {
      setMessage("Năm không hợp lệ. Nhập một năm (ví dụ 2025) hoặc năm học (ví dụ 2025-2026).");
      return;
    }
    try {
      const { data } = await api.post<SemesterRow>("semester", { name, year: y });
      setMessage(`Đã tạo học kỳ ${name} · năm ${y} (mã #${data.id}).`);
      setSemesterId(String(data.id));
      await loadSemesters();
      await loadSemesterData(String(data.id), data.status);
    } catch (err) {
      setMessage("Không tạo được học kỳ — xem thông báo chi tiết.");
      alertApiError(err, "Không tạo được học kỳ (có thể đã trùng HK + năm).", "Học kỳ");
    }
  };

  const action = async (type: "activate" | "lock" | "finalize" | "recalculate") => {
    if (!semesterId) {
      setMessage("Hãy chọn học kỳ ở Bước 2.");
      return;
    }
    try {
      const { data } = await api.post(`semester/${semesterId}/${type}`);
      const d = data as { semesterSnapshotCount?: number; yearSnapshotCount?: number };
      if (type === "activate") {
        setMessage("Đã mở kỳ nhập điểm (ACTIVE). Giáo viên có thể nhập/sửa điểm ở mục «Điểm số».");
      } else if (type === "lock") {
        setMessage("Đã khóa nhập điểm cho học kỳ này. Tiếp theo: bấm «Tổng kết học kỳ» để đưa vào báo cáo.");
      } else if (type === "finalize") {
        setMessage(
          `Đã tổng kết. Đã tạo ${d?.semesterSnapshotCount ?? 0} bản kết quả theo học sinh; cập nhật báo cáo năm: ${d?.yearSnapshotCount ?? 0} bản (nếu đủ HK1+HK2 đã tổng kết).`,
        );
      } else {
        setMessage(
          `Đã tính lại. Học kỳ: ${d?.semesterSnapshotCount ?? 0} bản; báo cáo năm: ${d?.yearSnapshotCount ?? 0} bản.`,
        );
      }
      const rows = await loadSemesters();
      const sem = rows.find((s) => String(s.id) === semesterId);
      await loadSemesterData(semesterId, sem?.status);
    } catch (err) {
      setMessage("Thao tác thất bại.");
      alertApiError(err, "Thao tác thất bại.", "Học kỳ");
    }
  };

  const saveEntry = async (id: number) => {
    const edit = entryEdits[id];
    if (!edit) return;
    const n = Number(edit.scoreValue);
    if (!Number.isFinite(n) || n < 0 || n > 10) {
      setMessage("Điểm phải từ 0 đến 10.");
      return;
    }
    try {
      setSavingEntryId(id);
      await api.put(`grades/${id}`, {
        scoreValue: n,
        note: edit.note.trim() || null,
      });
      setDismissedReviewIds((prev) => {
        if (prev.includes(id)) return prev;
        const next = [...prev, id];
        if (semesterId) writeDismissedReviewIds(semesterId, next);
        return next;
      });
      setEntryPage(1);
      setMessage(`Đã lưu bản ghi điểm #${id} — đã chuyển khỏi hàng đợi rà soát.`);
      await loadSemesterData(semesterId, selectedSemester?.status);
    } catch (err) {
      alertApiError(err, "Không lưu được điểm.", "Điểm");
    } finally {
      setSavingEntryId(null);
    }
  };

  /** Một dòng / HS / môn / loại điểm — bản mới nhất (trùng lịch sử không hiện ở rà soát). */
  const reviewEntries = useMemo(() => keepLatestEntryPerStudentSubjectType(entries), [entries]);

  const dismissedReviewSet = useMemo(() => new Set(dismissedReviewIds), [dismissedReviewIds]);

  /** Hàng đợi rà soát: đã Lưu thành công thì ẩn để dòng kế lên đầu. */
  const reviewQueueEntries = useMemo(
    () => reviewEntries.filter((e) => !dismissedReviewSet.has(e.id)),
    [reviewEntries, dismissedReviewSet],
  );

  useEffect(() => {
    if (!semesterId || reviewEntries.length === 0) return;
    const valid = new Set(reviewEntries.map((e) => e.id));
    setDismissedReviewIds((prev) => {
      const next = prev.filter((id) => valid.has(id));
      if (next.length === prev.length) return prev;
      writeDismissedReviewIds(semesterId, next);
      return next;
    });
  }, [reviewEntries, semesterId]);

  const summary = useMemo(() => {
    const students = new Set(reviewQueueEntries.map((e) => e.studentName));
    const classes = new Set(reviewQueueEntries.map((e) => e.className));
    const subjects = new Set(reviewQueueEntries.map((e) => e.subjectName || "Đánh giá chung"));
    const dismissedCount = reviewEntries.length - reviewQueueEntries.length;
    return {
      queueRemaining: reviewQueueEntries.length,
      totalMergedLatest: reviewEntries.length,
      dismissedCount,
      totalRawEntries: entries.length,
      studentCount: students.size,
      classCount: classes.size,
      subjectCount: subjects.size,
    };
  }, [reviewQueueEntries, reviewEntries.length, entries.length]);

  const classOptions = useMemo(() => {
    const set = new Set(reviewQueueEntries.map((e) => e.className).filter(Boolean));
    return ["", ...Array.from(set).sort()];
  }, [reviewQueueEntries]);

  const subjectOptions = useMemo(() => {
    const set = new Set(reviewQueueEntries.map((e) => e.subjectName || "Đánh giá chung"));
    return ["", ...Array.from(set).sort()];
  }, [reviewQueueEntries]);

  const filteredEntries = useMemo(() => {
    const q = entrySearch.trim().toLowerCase();
    return reviewQueueEntries.filter((e) => {
      if (entryClass && e.className !== entryClass) return false;
      const subj = e.subjectName || "Đánh giá chung";
      if (entrySubject && subj !== entrySubject) return false;
      if (q && !e.studentName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [reviewQueueEntries, entrySearch, entryClass, entrySubject]);

  const entryTotalPages = Math.max(1, Math.ceil(filteredEntries.length / pageSize));
  const entryPageSafe = Math.min(entryPage, entryTotalPages);
  const pagedEntries = useMemo(() => {
    const start = (entryPageSafe - 1) * pageSize;
    return filteredEntries.slice(start, start + pageSize);
  }, [filteredEntries, entryPageSafe]);

  useEffect(() => {
    setEntryPage(1);
  }, [semesterId, entrySearch, entryClass, entrySubject]);

  const canActivate = selectedSemester?.status === "DRAFT";
  const canLock = selectedSemester?.status === "ACTIVE";
  const canFinalize = selectedSemester?.status === "LOCKED";
  const canRecalculate = selectedSemester?.status === "LOCKED" || selectedSemester?.status === "FINALIZED";

  const userRole = localStorage.getItem("userRole") ?? "ADMIN";
  /** ACTIVE: GV/Admin sửa điểm. LOCKED: chỉ Admin (theo API). */
  const canEditReviewGrades =
    (selectedSemester?.status === "ACTIVE" && (userRole === "TEACHER" || userRole === "ADMIN")) ||
    (selectedSemester?.status === "LOCKED" && userRole === "ADMIN");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-900">Khóa và tổng kết học kỳ</h2>
        <p className="mt-1 text-gray-600">
          Thứ tự đặc tả: <b>Mở kỳ</b> (DRAFT→ACTIVE) → nhập điểm ở «Điểm số» / rà soát dưới đây → <b>Khóa</b> →{" "}
          <b>Tổng kết</b> để chốt snapshot và báo cáo.
        </p>
      </div>

      {selectedSemester ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-gray-200 bg-gray-50/80 px-4 py-3">
          {(() => {
            const st = selectedSemester.status;
            const steps = [
              { id: 1, label: "Nháp (chưa mở kỳ)", done: st !== "DRAFT", active: st === "DRAFT" },
              { id: 2, label: "ACTIVE — nhập điểm", done: st === "LOCKED" || st === "FINALIZED", active: st === "ACTIVE" },
              { id: 3, label: "Đã khóa", done: st === "FINALIZED", active: st === "LOCKED" },
              { id: 4, label: "Đã tổng kết", done: st === "FINALIZED", active: st === "FINALIZED" },
            ];
            return steps.map((s, i) => (
              <div key={s.id} className="flex items-center gap-2">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
                    s.done ? "bg-emerald-600 text-white" : s.active ? "bg-primary text-white" : "bg-gray-200 text-gray-600"
                  }`}
                >
                  {s.done ? "✓" : s.id}
                </span>
                <span className={`text-sm ${s.active ? "font-semibold text-gray-900" : "text-gray-600"}`}>{s.label}</span>
                {i < steps.length - 1 ? <span className="mx-1 text-gray-300">→</span> : null}
              </div>
            ));
          })()}
        </div>
      ) : null}

      <Card hover={false}>
        <p className="mb-3 text-sm font-medium text-gray-800">Bước 1 — Tạo hoặc chọn học kỳ</p>
        <div className="grid gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-500">Học kỳ</label>
            <select
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            >
              <option value="HK1">Học kỳ 1 (HK1)</option>
              <option value="HK2">Học kỳ 2 (HK2)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-500">
              Năm (2025) hoặc năm học đầy đủ (2025-2026)
            </label>
            <input
              value={year}
              onChange={(e) => setYear(e.target.value)}
              placeholder="2025 hoặc 2025-2026"
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            />
          </div>
          <div className="flex items-end">
            <MotionButton type="button" variant="primary" className="w-full md:w-auto" onClick={createSemester}>
              Tạo học kỳ mới
            </MotionButton>
          </div>
        </div>
      </Card>

      <Card hover={false}>
        <p className="mb-3 text-sm font-medium text-gray-800">Bước 2 — Mở kỳ, khóa và tổng kết</p>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-7">
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-medium text-gray-500">Học kỳ đang xử lý</label>
            <select
              value={semesterId}
              onChange={(e) => setSemesterId(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            >
              <option value="">— Chọn —</option>
              {semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · Năm {s.year} · {statusToVi(s.status)}
                </option>
              ))}
            </select>
            {selectedSemester ? (
              <p className="mt-1 text-xs text-gray-500">Mã trong hệ thống: #{selectedSemester.id}</p>
            ) : null}
          </div>
          <MotionButton
            type="button"
            variant="secondary"
            className="self-end"
            disabled={!canActivate}
            title={canActivate ? "Cho phép giáo viên nhập điểm (DRAFT → ACTIVE)" : "Chỉ khi học kỳ đang ở trạng thái Nháp"}
            onClick={() => void action("activate")}
          >
            Mở kỳ nhập điểm
          </MotionButton>
          <MotionButton
            type="button"
            variant="secondary"
            className="self-end"
            disabled={!canLock}
            title={canLock ? "Khóa nhập điểm (ACTIVE → LOCKED)" : "Chỉ khi kỳ đang ACTIVE"}
            onClick={() => void action("lock")}
          >
            Khóa điểm
          </MotionButton>
          <MotionButton
            type="button"
            variant="primary"
            className="self-end"
            disabled={!canFinalize}
            title={canFinalize ? "Tạo bản tổng kết và đưa vào báo cáo" : "Cần khóa điểm trước"}
            onClick={() => void action("finalize")}
          >
            Tổng kết học kỳ
          </MotionButton>
          <MotionButton
            type="button"
            variant="secondary"
            className="self-end"
            disabled={!canRecalculate}
            title="Tính lại sau khi đã khóa (nếu có chỉnh dữ liệu đặc biệt)"
            onClick={() => void action("recalculate")}
          >
            Tính lại
          </MotionButton>
        </div>
        <p className="mt-3 text-xs text-gray-500">
          Gợi ý: chỉ bấm <b>Tổng kết</b> khi đã rà xong bảng điểm. Sau tổng kết, muốn sửa điểm gốc thường cần quy trình đặc biệt (hiện hệ thống khóa sửa theo học kỳ).
        </p>
      </Card>

      <div className="grid gap-4 md:grid-cols-4">
        <Card hover={false}>
          <p className="text-sm text-gray-600">Kỳ đang chọn</p>
          <p className="mt-2 text-xl font-semibold text-gray-900">
            {selectedSemester ? `${selectedSemester.name} ${selectedSemester.year}` : "—"}
          </p>
        </Card>
        <Card hover={false}>
          <p className="text-sm text-gray-600">Trạng thái</p>
          <p className="mt-2 text-xl font-semibold text-gray-900">{selectedSemester ? statusToVi(selectedSemester.status) : "—"}</p>
        </Card>
        <Card hover={false}>
          <p className="text-sm text-gray-600">Còn trong hàng đợi rà soát</p>
          <p className="mt-2 text-xl font-semibold text-gray-900">{summary.queueRemaining}</p>
          <p className="mt-1 text-xs text-gray-500">
            Tổng dòng gộp: {summary.totalMergedLatest}
            {summary.dismissedCount > 0 ? ` · Đã lưu ẩn: ${summary.dismissedCount}` : ""}
          </p>
          {summary.totalRawEntries > summary.totalMergedLatest ? (
            <p className="mt-1 text-xs text-gray-500">Bản ghi thô trong DB: {summary.totalRawEntries}</p>
          ) : null}
        </Card>
        <Card hover={false}>
          <p className="text-sm text-gray-600">Học sinh / Lớp / Môn</p>
          <p className="mt-2 text-xl font-semibold text-gray-900">
            {summary.studentCount} / {summary.classCount} / {summary.subjectCount}
          </p>
        </Card>
      </div>

      <Card hover={false}>
        <h3 className="mb-1 font-semibold text-gray-900">Kết quả tổng hợp theo học sinh</h3>
        <p className="mb-3 text-sm text-gray-600">
          Khi kỳ chưa <b>tổng kết</b> (Nháp / ACTIVE / Đã khóa), bảng dưới là <b>xem trước</b> tính từ điểm chi tiết. Sau <b>Tổng kết học kỳ</b>, hệ thống lưu bản chính thức vào báo cáo.
        </p>
        {selectedSemester && selectedSemester.status !== "FINALIZED" ? (
          <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50/90 px-4 py-3 text-sm text-sky-950">
            <span className="font-semibold">Xem trước — </span>
            số liệu đồng bộ với điểm đã nhập; không cần bấm Tổng kết để xem tạm. Bản lưu cho báo cáo chỉ tạo khi bấm <b>Tổng kết học kỳ</b>.
            <span className="mt-2 block text-sky-900/90">
              Cột <b>Điểm TB kỳ</b> chỉ tính từ <b>điểm các môn học</b>. Nếu một học sinh mới có điểm hành vi (thái độ, nhóm…) mà chưa có điểm môn, hệ thống vẫn hiện tên với ô điểm là «—» và hạnh kiểm theo điểm hành vi.
            </span>
          </div>
        ) : null}
        {selectedSemester?.status === "FINALIZED" ? (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-900">
            Học kỳ này đã <b>tổng kết</b>: phần rà soát từng dòng điểm không còn hiển thị ở trang này; dữ liệu đã chuyển vào bảng bên dưới. Xem điểm từng loại (nếu cần) tại mục{" "}
            <b>Điểm số</b> — chỉ xem, không sửa theo quy định khóa kỳ.
          </div>
        ) : null}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Học sinh</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Lớp</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Điểm TB kỳ</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Hạnh kiểm</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Xếp loại</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Hạng lớp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {semesterResults.map((r) => (
                <tr key={r.isPreview ? `pv-${r.studentId}` : r.id}>
                  <td className="px-4 py-2">{r.studentName}</td>
                  <td className="px-4 py-2">{r.className}</td>
                  <td className="px-4 py-2">{r.avgScore == null ? "—" : r.avgScore}</td>
                  <td className="px-4 py-2">{r.conduct || "—"}</td>
                  <td className="px-4 py-2">{classificationToVi(r.classification)}</td>
                  <td className="px-4 py-2">{r.rankInClass}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {semesterResults.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">
            {selectedSemester?.status === "FINALIZED" ? (
              <>
                Chưa có bản ghi tổng hợp trong CSDL. Thử <b>Tính lại</b> nếu vừa chỉnh dữ liệu.
              </>
            ) : (
              <>
                Chưa có đủ điểm môn để tính trung bình, hoặc chưa nhập điểm. Nhập và lưu ở mục <b>Điểm số</b> hoặc bảng rà soát phía dưới — bảng này sẽ cập nhật theo.
              </>
            )}
          </p>
        ) : null}
      </Card>

      {selectedSemester?.status === "FINALIZED" ? (
        <Card hover={false} className="border-dashed border-gray-300 bg-gray-50/50">
          <h3 className="mb-1 font-semibold text-gray-900">Rà soát điểm chi tiết</h3>
          <p className="text-sm text-gray-600">
            Không hiển thị tại đây sau khi tổng kết — điểm đã được tổng hợp ở <b>Kết quả tổng hợp theo học sinh</b> phía trên. Tra cứu lịch sử điểm từng cột tại <b>Điểm số</b>.
          </p>
        </Card>
      ) : (
      <Card hover={false}>
        <h3 className="mb-1 font-semibold text-gray-900">Rà soát điểm chi tiết (trước khi tổng kết)</h3>
        <p className="mb-3 text-sm text-gray-600">
          {selectedSemester?.status === "LOCKED" ? (
            userRole === "ADMIN" ? (
              <>
                Kỳ đã <b>khóa</b> (chưa tổng kết): tài khoản <b>quản trị</b> vẫn có thể chỉnh điểm tại đây để rà soát lần cuối, rồi bấm <b>Tổng kết học kỳ</b>. Giáo viên không sửa được khi kỳ đã khóa.
              </>
            ) : (
              <>
                Kỳ đã <b>khóa</b>: không sửa điểm tại đây. Liên hệ quản trị nếu cần chỉnh, hoặc chờ <b>Tổng kết học kỳ</b> / <b>Tính lại</b> theo quy trình.
              </>
            )
          ) : selectedSemester?.status === "DRAFT" ? (
            <>
              Kỳ đang <b>Nháp</b>: chưa nhập điểm. Admin bấm <b>Mở kỳ nhập điểm</b> (→ ACTIVE), sau đó GV vào <b>Điểm số</b> hoặc sửa tại đây.
            </>
          ) : (
            <>
              Kỳ đang <b>ACTIVE</b>: chỉnh điểm tại đây hoặc vào <b>Điểm số</b>. Sau đó <b>Khóa điểm</b> rồi <b>Tổng kết học kỳ</b>.
            </>
          )}
        </p>
        <p className="mb-4 rounded-lg border border-amber-100 bg-amber-50/90 px-3 py-2 text-xs text-amber-950">
          <span className="font-medium">Gộp hiển thị:</span> với mỗi học sinh + môn + loại điểm (miệng, 15 phút, giữa kỳ…), chỉ hiện{" "}
          <b>bản cập nhật gần nhất</b> theo ngày đánh giá. Các lần nhập trước không còn trong bảng rà soát này (vẫn lưu trong CSDL để tổng kết dùng đủ dữ liệu theo quy tắc hệ thống).
        </p>
        <p className="mb-4 rounded-lg border border-emerald-100 bg-emerald-50/90 px-3 py-2 text-xs text-emerald-950">
          <span className="font-medium">Hàng đợi rà soát:</span> mỗi lần bấm <b>Lưu</b>, dòng đó được coi là đã xong — <b>tự ẩn</b> và dòng kế tiếp trong danh sách (sau bộ lọc) sẽ lên đầu; trang được đưa về trang 1 để luôn thấy phần còn lại từ trên xuống. Muốn thấy lại các dòng đã lưu, bấm{" "}
          <b>Hiện lại các dòng đã lưu</b> (trên máy bạn, trạng thái ẩn được nhớ theo học kỳ).
        </p>
        {canEditReviewGrades && summary.dismissedCount > 0 ? (
          <div className="mb-4">
            <MotionButton
              type="button"
              variant="secondary"
              onClick={() => {
                setDismissedReviewIds([]);
                if (semesterId) writeDismissedReviewIds(semesterId, []);
                setEntryPage(1);
                setMessage("Đã hiện lại toàn bộ dòng trong hàng đợi rà soát.");
              }}
            >
              Hiện lại các dòng đã lưu ({summary.dismissedCount})
            </MotionButton>
          </div>
        ) : null}
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="min-w-[180px] flex-1">
            <label className="mb-1 block text-xs font-medium text-gray-500">Tìm học sinh</label>
            <input
              value={entrySearch}
              onChange={(e) => setEntrySearch(e.target.value)}
              placeholder="Gõ tên..."
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            />
          </div>
          <div className="min-w-[140px]">
            <label className="mb-1 block text-xs font-medium text-gray-500">Lớp</label>
            <select
              value={entryClass}
              onChange={(e) => setEntryClass(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            >
              <option value="">Tất cả lớp</option>
              {classOptions.filter(Boolean).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-[160px]">
            <label className="mb-1 block text-xs font-medium text-gray-500">Môn</label>
            <select
              value={entrySubject}
              onChange={(e) => setEntrySubject(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            >
              <option value="">Tất cả môn</option>
              {subjectOptions.filter(Boolean).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <p className="text-sm text-gray-600">
            Hiển thị{" "}
            <span className="font-semibold text-gray-900">
              {filteredEntries.length === 0 ? 0 : (entryPageSafe - 1) * pageSize + 1}–
              {Math.min(entryPageSafe * pageSize, filteredEntries.length)}
            </span>{" "}
            / {filteredEntries.length} bản ghi
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] border-collapse text-left">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Học sinh</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Lớp</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Môn</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Loại điểm</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Ngày ĐG</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Điểm</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Ghi chú</th>
                <th className="px-4 py-2 text-sm font-semibold text-gray-700">Lưu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {pagedEntries.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-2">{e.studentName}</td>
                  <td className="px-4 py-2">{e.className}</td>
                  <td className="px-4 py-2">{e.subjectName || "Đánh giá chung"}</td>
                  <td className="px-4 py-2 text-xs">{scoreTypeToVi(e.scoreType)}</td>
                  <td className="px-4 py-2 whitespace-nowrap text-xs text-gray-600">{e.evaluatedAt || "—"}</td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min={0}
                      max={10}
                      step={0.1}
                      disabled={!canEditReviewGrades}
                      value={entryEdits[e.id]?.scoreValue ?? String(e.scoreValue)}
                      onChange={(ev) =>
                        setEntryEdits((prev) => ({
                          ...prev,
                          [e.id]: {
                            scoreValue: ev.target.value,
                            note: prev[e.id]?.note ?? e.note ?? "",
                          },
                        }))
                      }
                      className="w-24 rounded-lg border border-gray-200 px-2 py-1 outline-none focus:ring-2 focus:ring-primary/25 disabled:bg-gray-100"
                    />
                  </td>
                  <td className="px-4 py-2">
                    <input
                      disabled={!canEditReviewGrades}
                      value={entryEdits[e.id]?.note ?? e.note ?? ""}
                      onChange={(ev) =>
                        setEntryEdits((prev) => ({
                          ...prev,
                          [e.id]: {
                            scoreValue: prev[e.id]?.scoreValue ?? String(e.scoreValue),
                            note: ev.target.value,
                          },
                        }))
                      }
                      className="w-full min-w-[220px] rounded-lg border border-gray-200 px-2 py-1 outline-none focus:ring-2 focus:ring-primary/25 disabled:bg-gray-100"
                    />
                  </td>
                  <td className="px-4 py-2">
                    <MotionButton
                      type="button"
                      variant="secondary"
                      disabled={!canEditReviewGrades || savingEntryId === e.id}
                      onClick={() => void saveEntry(e.id)}
                    >
                      Lưu
                    </MotionButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filteredEntries.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">Không có bản ghi nào khớp bộ lọc.</p>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <MotionButton
              type="button"
              variant="secondary"
              disabled={entryPageSafe <= 1}
              onClick={() => setEntryPage((p) => Math.max(1, p - 1))}
            >
              Trang trước
            </MotionButton>
            <span className="text-sm text-gray-600">
              Trang {entryPageSafe} / {entryTotalPages}
            </span>
            <MotionButton
              type="button"
              variant="secondary"
              disabled={entryPageSafe >= entryTotalPages}
              onClick={() => setEntryPage((p) => Math.min(entryTotalPages, p + 1))}
            >
              Trang sau
            </MotionButton>
          </div>
        )}
      </Card>
      )}

      {message ? (
        <Card hover={false}>
          <p className="text-sm text-gray-700">{message}</p>
        </Card>
      ) : null}
    </div>
  );
}
