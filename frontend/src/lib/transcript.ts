/**
 * Helpers tính toán & in học bạ học sinh dùng chung cho trang Quản lý điểm
 * và trang Báo cáo. Nhận dữ liệu thô (yearResults, semesterResults, gradeEntries)
 * → tính matrix môn × HK1/HK2/Cả năm + sinh HTML A4 để in.
 */

export interface TranscriptStudent {
  id: number;
  name: string;
  studentCode?: string;
  className?: string;
  isActive?: boolean;
}

export interface TranscriptAchievement {
  id?: number;
  title: string;
  level: string;
  reward?: string | null;
  organization?: string | null;
  year: number;
}

export interface TranscriptYearRow {
  year: number;
  className: string;
  avgYearScore: number | null;
  classification: string;
  conduct: string | null;
  rankInGrade?: number;
  rankInSchool?: number;
  achievements?: TranscriptAchievement[];
  /** TB/xếp loại suy ra từ học kỳ — chưa có bản ghi tổng kết năm trong DB */
  isProvisional?: boolean;
  provisionalNote?: string;
}

export interface TranscriptSemesterRow {
  year: number;
  semesterName: string; // "HK1" | "HK2"
  avgScore: number | null;
  classification: string;
  conduct: string | null;
  rankInClass?: number;
}

export interface TranscriptGradeEntry {
  subjectId: number | null;
  subjectName: string | null;
  scoreType: string;
  category: string;
  scoreValue: number;
  semesterName?: string | null;
  semesterYear?: number | null;
  academicYear: string;
}

export interface TranscriptSubjectRow {
  subject: string;
  hk1: number | null;
  hk2: number | null;
  yearAvg: number | null;
}

export interface TranscriptSubjectYearGroup {
  year: number;
  rows: TranscriptSubjectRow[];
}

export function classificationToVi(value: string) {
  const map: Record<string, string> = {
    EXCELLENT: "Giỏi",
    GOOD: "Khá",
    AVERAGE: "Trung bình",
    PASS: "Đạt",
    NEEDS_IMPROVEMENT: "Cần cố gắng",
  };
  return map[value] || value;
}

/** Cùng logic xếp loại học lực với backend (`semesterService.classify`). */
export function classifyAvg(avg: number | null | undefined): string {
  if (avg == null || Number.isNaN(Number(avg))) return "NEEDS_IMPROVEMENT";
  const a = Number(avg);
  if (a >= 9) return "EXCELLENT";
  if (a >= 8) return "GOOD";
  if (a >= 6.5) return "AVERAGE";
  if (a >= 5) return "PASS";
  return "NEEDS_IMPROVEMENT";
}

export interface YearResultOfficialInput {
  year: number;
  className?: string | null;
  avgYearScore?: number | null;
  classification: string;
  conduct?: string | null;
  rankInGrade?: number | null;
  rankInSchool?: number | null;
  achievements?: TranscriptAchievement[];
}

export interface SemesterResultInput {
  id?: number;
  year: number;
  semesterName: string;
  className?: string | null;
  avgScore?: number | null;
  classification?: string;
  conduct?: string | null;
}

/**
 * Bản ghi `student_year_result` chỉ có sau khi **cả HK1 và HK2** của năm đó đã FINALIZED
 * và hệ thống chạy tổng kết năm. Kỳ đang mở hoặc thiếu một học kỳ → bổ sung dòng tạm tính
 * từ `student_semester_result` để giao diện không “tụt” một năm học.
 */
export function mergeYearJourneyRows(
  officialRows: YearResultOfficialInput[],
  semesterRows: SemesterResultInput[],
): TranscriptYearRow[] {
  const byOfficialYear = new Map<number, YearResultOfficialInput>();
  for (const r of officialRows) {
    byOfficialYear.set(r.year, r);
  }

  const byYearSem = new Map<number, Map<string, SemesterResultInput>>();
  const sortedSem = [...semesterRows].sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
  for (const s of sortedSem) {
    const name = String(s.semesterName || "").trim().toUpperCase();
    if (name !== "HK1" && name !== "HK2") continue;
    if (!byYearSem.has(s.year)) byYearSem.set(s.year, new Map());
    const m = byYearSem.get(s.year)!;
    if (!m.has(name)) m.set(name, s);
  }

  const years = new Set<number>();
  officialRows.forEach((r) => years.add(r.year));
  byYearSem.forEach((_v, y) => years.add(y));

  const out: TranscriptYearRow[] = [];
  for (const year of [...years].sort((a, b) => a - b)) {
    const off = byOfficialYear.get(year);
    if (off) {
      out.push({
        year,
        className: off.className || "—",
        avgYearScore: off.avgYearScore ?? null,
        classification: off.classification,
        conduct: off.conduct ?? null,
        rankInGrade: off.rankInGrade ?? undefined,
        rankInSchool: off.rankInSchool ?? undefined,
        achievements: off.achievements,
        isProvisional: false,
      });
      continue;
    }

    const sm = byYearSem.get(year);
    if (!sm) continue;
    const hk1 = sm.get("HK1");
    const hk2 = sm.get("HK2");
    if (!hk1 && !hk2) continue;

    const className = (hk2?.className || hk1?.className || "—") as string;
    let avgYearScore: number | null = null;
    let classification: string;
    const conduct = (hk2?.conduct ?? hk1?.conduct) ?? null;
    let note: string;

    if (hk1 && hk2) {
      avgYearScore = Number(((Number(hk1.avgScore) + Number(hk2.avgScore)) / 2).toFixed(1));
      classification = classifyAvg(avgYearScore);
      note =
        "Ước tính từ TB hai học kỳ — bản tổng kết năm chính thức sẽ có sau khi hoàn tất tổng kết năm trong hệ thống.";
    } else if (hk1) {
      avgYearScore = Number(Number(hk1.avgScore).toFixed(1));
      classification = classifyAvg(avgYearScore);
      note =
        "Theo học kỳ I — học kỳ II chưa khóa/tổng kết hoặc năm học chưa kết thúc nên chưa có TB cả năm chính thức trong học bạ.";
    } else {
      avgYearScore = Number(Number(hk2!.avgScore).toFixed(1));
      classification = classifyAvg(avgYearScore);
      note =
        "Theo học kỳ II — thiếu dữ liệu học kỳ I trong hệ thống hoặc chưa tổng kết đủ năm.";
    }

    out.push({
      year,
      className,
      avgYearScore,
      classification,
      conduct,
      achievements: [],
      isProvisional: true,
      provisionalNote: note,
    });
  }

  return out.sort((a, b) => a.year - b.year);
}

/** Tính trung bình theo môn × HK trong từng năm từ entries chi tiết. */
export function buildSubjectMatrix(entries: TranscriptGradeEntry[]): TranscriptSubjectYearGroup[] {
  type Cell = { num: number; den: number };
  const byYear = new Map<number, { hk1: Map<string, Cell>; hk2: Map<string, Cell> }>();
  const weightOf = (type: string) => {
    if (type === "MIDTERM") return 2;
    if (type === "FINAL" || type === "FINAL_EXAM") return 3;
    return 1;
  };
  for (const e of entries) {
    if (e.subjectId == null) continue;
    if (e.category === "BEHAVIOR" || e.category === "BEHAVIORAL") continue;
    const subject = e.subjectName || `Môn #${e.subjectId}`;
    const yr = Number(e.semesterYear ?? Number(String(e.academicYear || "").slice(0, 4)));
    if (!Number.isFinite(yr)) continue;
    if (!byYear.has(yr)) byYear.set(yr, { hk1: new Map(), hk2: new Map() });
    const slot = byYear.get(yr)!;
    const target = e.semesterName === "HK2" ? slot.hk2 : slot.hk1;
    if (!target.has(subject)) target.set(subject, { num: 0, den: 0 });
    const cell = target.get(subject)!;
    const w = weightOf(e.scoreType);
    cell.num += Number(e.scoreValue) * w;
    cell.den += w;
  }
  return Array.from(byYear.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([year, slot]) => {
      const subjects = new Set<string>();
      slot.hk1.forEach((_v, k) => subjects.add(k));
      slot.hk2.forEach((_v, k) => subjects.add(k));
      const rows = Array.from(subjects)
        .sort((a, b) => a.localeCompare(b, "vi"))
        .map((subject) => {
          const a = slot.hk1.get(subject);
          const b = slot.hk2.get(subject);
          const hk1 = a && a.den > 0 ? Number((a.num / a.den).toFixed(2)) : null;
          const hk2 = b && b.den > 0 ? Number((b.num / b.den).toFixed(2)) : null;
          const yearAvg =
            hk1 != null && hk2 != null
              ? Number(((hk1 + hk2) / 2).toFixed(2))
              : hk1 ?? hk2 ?? null;
          return { subject, hk1, hk2, yearAvg };
        });
      return { year, rows };
    });
}

function escapeHtml(raw: unknown) {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Sinh HTML A4 cho học bạ + mở cửa sổ in. */
export function printTranscript(args: {
  student: TranscriptStudent;
  yearRows: TranscriptYearRow[];
  subjectMatrix: TranscriptSubjectYearGroup[];
}) {
  const { student, yearRows, subjectMatrix } = args;

  const yearsAsc = [...yearRows].sort((a, b) => a.year - b.year);
  const journeyRows =
    yearsAsc.length > 0
      ? yearsAsc
          .map((y) => {
            const prov = y.isProvisional
              ? `<div class="muted" style="font-size:9pt">Tạm tính (theo HK)</div>${y.provisionalNote ? `<div class="muted" style="font-size:8pt;line-height:1.25">${escapeHtml(y.provisionalNote)}</div>` : ""}`
              : "";
            return `<tr><td>${y.year}-${y.year + 1}${prov}</td><td>${escapeHtml(y.className || "—")}</td><td>${y.avgYearScore ?? "—"}</td><td>${escapeHtml(classificationToVi(y.classification))}</td><td>${escapeHtml(y.conduct || "—")}</td><td>${y.rankInGrade ?? "—"}</td><td>${y.rankInSchool ?? "—"}</td></tr>`;
          })
          .join("")
      : `<tr><td colspan="7">Chưa có dữ liệu tổng kết năm</td></tr>`;

  const subjectBlocks =
    subjectMatrix.length > 0
      ? subjectMatrix
          .map(
            (g) => `
        <h3 class="block-title">Năm học ${g.year}-${g.year + 1}</h3>
        <table class="score-table">
          <thead>
            <tr>
              <th>Môn học</th>
              <th>HK I</th>
              <th>HK II</th>
              <th>Cả năm</th>
            </tr>
          </thead>
          <tbody>
            ${
              g.rows.length === 0
                ? `<tr><td colspan="4">Chưa có điểm</td></tr>`
                : g.rows
                    .map(
                      (r) =>
                        `<tr><td class="left">${escapeHtml(r.subject)}</td><td>${r.hk1 ?? "—"}</td><td>${r.hk2 ?? "—"}</td><td>${r.yearAvg ?? "—"}</td></tr>`,
                    )
                    .join("")
            }
          </tbody>
        </table>`,
          )
          .join("")
      : `<p class="muted">Chưa có dữ liệu điểm chi tiết.</p>`;

  const allAchievements = yearRows.flatMap((y) =>
    !y.isProvisional && Array.isArray(y.achievements) ? y.achievements : [],
  );
  const achievementRows =
    allAchievements.length > 0
      ? allAchievements
          .map(
            (a) =>
              `<li>${escapeHtml(a.title)}${a.reward ? ` — ${escapeHtml(a.reward)}` : ""}${a.organization ? ` (${escapeHtml(a.organization)})` : ""} — ${a.year}</li>`,
          )
          .join("")
      : "<li>Không có</li>";

  const statusText = student.isActive ? "Đang học" : "Đã tốt nghiệp / rời trường";

  const html = `
    <html>
    <head>
      <meta charset="utf-8" />
      <title>Học bạ ${escapeHtml(student.name)}</title>
      <style>
        @page { size: A4; margin: 18mm; }
        * { box-sizing: border-box; }
        body { font-family: "Times New Roman", serif; font-size: 12.5pt; color: #000; }
        h1 { font-size: 18pt; margin: 0; text-align: center; text-transform: uppercase; }
        h2 { font-size: 14pt; text-align: center; text-transform: uppercase; margin: 18px 0 8px; }
        h3.block-title { font-size: 13pt; margin: 14px 0 4px; }
        .header-info { margin: 14px 0 18px; line-height: 1.6; }
        .header-info b { display: inline-block; min-width: 130px; }
        .score-table { width: 100%; border-collapse: collapse; margin-top: 6px; }
        .score-table th, .score-table td { border: 1px solid #000; padding: 4px 6px; text-align: center; vertical-align: middle; }
        .score-table th { background: #f3f4f6; font-weight: 700; }
        .score-table td.left { text-align: left; }
        ul { margin: 4px 0 0 22px; padding: 0; }
        .muted { color: #666; font-style: italic; }
        .footer { margin-top: 28px; display: flex; justify-content: space-between; }
        .sign { width: 45%; text-align: center; }
        .sig-space { height: 80px; }
      </style>
    </head>
    <body>
      <h1>Học bạ trung học phổ thông</h1>
      <p style="text-align:center; font-style: italic; margin-top: 6px;">(Sao lưu từ hệ thống Quản lý học đường)</p>

      <div class="header-info">
        <div><b>Họ và tên:</b> ${escapeHtml(student.name)}</div>
        <div><b>Mã học sinh:</b> ${escapeHtml(student.studentCode || "—")}</div>
        <div><b>Lớp gần nhất:</b> ${escapeHtml(student.className || "—")}</div>
        <div><b>Trạng thái:</b> ${escapeHtml(statusText)}</div>
      </div>

      <h2>Quá trình học tập</h2>
      <table class="score-table">
        <thead>
          <tr>
            <th>Năm học</th>
            <th>Lớp</th>
            <th>TB cả năm</th>
            <th>Xếp loại</th>
            <th>Hạnh kiểm</th>
            <th>Hạng khối</th>
            <th>Hạng trường</th>
          </tr>
        </thead>
        <tbody>${journeyRows}</tbody>
      </table>

      <h2>Điểm theo môn từng năm</h2>
      ${subjectBlocks}

      <h2>Thành tích cá nhân</h2>
      <ul>${achievementRows}</ul>

      <div class="footer">
        <div class="sign">
          <div><i>Giáo viên chủ nhiệm</i></div>
          <div class="sig-space"></div>
          <div>(Ký, ghi rõ họ tên)</div>
        </div>
        <div class="sign">
          <div><i>Hiệu trưởng</i></div>
          <div class="sig-space"></div>
          <div>(Ký, đóng dấu)</div>
        </div>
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
}

/** Bảng điểm 1 học kỳ — in A4. Mỗi môn × các loại điểm chi tiết. */
export function printSemesterScores(args: {
  student: TranscriptStudent;
  semesterLabel: string; // "HK1 2025-2026"
  entries: TranscriptGradeEntry[];
  semesterSummary?: TranscriptSemesterRow | null;
}) {
  const { student, semesterLabel, entries, semesterSummary } = args;

  // group by subject
  type Group = {
    subject: string;
    regular: Array<{ type: string; value: number }>;
    periodic: Array<{ type: string; value: number }>;
    behavior: Array<{ type: string; value: number }>;
    finalExam: Array<{ type: string; value: number }>;
    weighted: number | null;
  };
  const groups = new Map<string, Group>();
  const weightOf = (type: string) => {
    if (type === "MIDTERM") return 2;
    if (type === "FINAL" || type === "FINAL_EXAM") return 3;
    return 1;
  };

  for (const e of entries) {
    const subject = e.subjectId == null ? "Đánh giá hành vi" : e.subjectName || "Đánh giá chung";
    if (!groups.has(subject)) {
      groups.set(subject, {
        subject,
        regular: [],
        periodic: [],
        behavior: [],
        finalExam: [],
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
  const fmtList = (items: Array<{ type: string; value: number }>) =>
    items.length === 0
      ? "—"
      : items.map((x) => `${escapeHtml(scoreTypeViMap[x.type] || x.type)}: <b>${x.value}</b>`).join(" · ");

  const rows = Array.from(groups.values())
    .sort((a, b) => a.subject.localeCompare(b.subject, "vi"))
    .map(
      (g) => `
      <tr>
        <td class="left"><b>${escapeHtml(g.subject)}</b></td>
        <td class="left">${fmtList(g.regular)}</td>
        <td class="left">${fmtList(g.periodic)}</td>
        <td class="left">${fmtList(g.finalExam)}</td>
        <td class="left">${fmtList(g.behavior)}</td>
        <td><b>${g.weighted ?? "—"}</b></td>
      </tr>`,
    )
    .join("");

  const summaryHtml = semesterSummary
    ? `
      <table class="score-table" style="margin-top: 12px;">
        <thead>
          <tr>
            <th>Điểm trung bình</th>
            <th>Xếp loại</th>
            <th>Hạnh kiểm</th>
            <th>Hạng lớp</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><b>${semesterSummary.avgScore ?? "—"}</b></td>
            <td>${escapeHtml(classificationToVi(semesterSummary.classification))}</td>
            <td>${escapeHtml(semesterSummary.conduct || "—")}</td>
            <td>${semesterSummary.rankInClass ?? "—"}</td>
          </tr>
        </tbody>
      </table>`
    : "";

  const html = `
    <html>
    <head>
      <meta charset="utf-8" />
      <title>Bảng điểm ${escapeHtml(student.name)} — ${escapeHtml(semesterLabel)}</title>
      <style>
        @page { size: A4 landscape; margin: 14mm; }
        * { box-sizing: border-box; }
        body { font-family: "Times New Roman", serif; font-size: 12pt; color: #000; }
        h1 { font-size: 17pt; margin: 0; text-align: center; text-transform: uppercase; }
        .sub { text-align: center; font-style: italic; margin: 4px 0 14px; }
        .header-info { margin: 0 0 14px; line-height: 1.6; }
        .header-info b { display: inline-block; min-width: 110px; }
        .score-table { width: 100%; border-collapse: collapse; }
        .score-table th, .score-table td { border: 1px solid #000; padding: 5px 7px; vertical-align: middle; }
        .score-table th { background: #f3f4f6; font-weight: 700; text-align: center; }
        .score-table td { text-align: center; }
        .score-table td.left { text-align: left; }
        .footer { margin-top: 24px; display: flex; justify-content: space-between; }
        .sign { width: 45%; text-align: center; }
        .sig-space { height: 70px; }
      </style>
    </head>
    <body>
      <h1>Bảng điểm học kỳ</h1>
      <p class="sub">${escapeHtml(semesterLabel)}</p>
      <div class="header-info">
        <div><b>Họ và tên:</b> ${escapeHtml(student.name)} &nbsp;&nbsp; <b>Mã học sinh:</b> ${escapeHtml(student.studentCode || "—")}</div>
        <div><b>Lớp:</b> ${escapeHtml(student.className || "—")}</div>
      </div>

      <table class="score-table">
        <thead>
          <tr>
            <th rowspan="2">Môn học / Đánh giá</th>
            <th colspan="3">Điểm theo loại</th>
            <th rowspan="2">Đánh giá hành vi</th>
            <th rowspan="2">TB có trọng số</th>
          </tr>
          <tr>
            <th>Điểm thường xuyên</th>
            <th>Điểm định kỳ</th>
            <th>Thi cuối kỳ</th>
          </tr>
        </thead>
        <tbody>
          ${rows || `<tr><td colspan="6">Chưa có dữ liệu điểm</td></tr>`}
        </tbody>
      </table>

      ${summaryHtml}

      <div class="footer">
        <div class="sign">
          <div><i>Giáo viên chủ nhiệm</i></div>
          <div class="sig-space"></div>
          <div>(Ký, ghi rõ họ tên)</div>
        </div>
        <div class="sign">
          <div><i>Hiệu trưởng</i></div>
          <div class="sig-space"></div>
          <div>(Ký, đóng dấu)</div>
        </div>
      </div>
    </body>
    </html>`;

  const w = window.open("", "_blank", "width=1200,height=820");
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  w.print();
}

/** CSV utility — dùng chung cho mọi trang xuất CSV. */
export function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>) {
  const escapeCell = (raw: unknown) => {
    const value = String(raw ?? "");
    if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
    return value;
  };
  const csv = [headers.map(escapeCell).join(","), ...rows.map((r) => r.map(escapeCell).join(","))].join("\n");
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
