import { useEffect, useState, type FormEvent } from "react";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";
import { api } from "../../lib/api";

type PeriodType = "calendar_year" | "academic_year";

interface JobStatus {
  id?: string;
  status?: string;
  error?: string;
  fileName?: string;
}

const ExportReport = () => {
  const [periodType, setPeriodType] = useState<PeriodType>("calendar_year");
  const [periodValue, setPeriodValue] = useState("2026");
  const [jobId, setJobId] = useState<string | null>(null);
  const [job, setJob] = useState<JobStatus | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    const onReady = (e: Event) => {
      const d = (e as CustomEvent<{ jobId?: string }>).detail;
      if (d?.jobId && (!jobId || d.jobId === jobId)) {
        setMsg(`Export sẵn sàng (job ${d.jobId}). Nhấn «Kiểm tra» hoặc tải xuống.`);
      }
    };
    window.addEventListener("qlh:export-ready", onReady);
    return () => window.removeEventListener("qlh:export-ready", onReady);
  }, [jobId]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      const { data } = await api.post<{ jobId: string; status: string }>("exports/jobs", {
        periodType,
        periodValue: periodType === "academic_year" ? periodValue.trim() : String(Number(periodValue)),
        format: "xlsx",
      });
      setJobId(data.jobId);
      setJob({ id: data.jobId, status: data.status });
      setMsg("Đã tạo job xuất — đang xử lý…");
    } catch (ex: unknown) {
      const m =
        typeof ex === "object" && ex && "response" in ex
          ? String((ex as { response?: { data?: { message?: string } } }).response?.data?.message || "")
          : "";
      setErr(m || "Không tạo được job.");
    }
  };

  const poll = async () => {
    if (!jobId) return;
    setErr("");
    try {
      const { data } = await api.get<JobStatus>(`exports/jobs/${jobId}`);
      setJob(data);
      if (data.status === "done") setMsg("Hoàn tất — có thể tải file.");
      if (data.status === "failed") setErr(data.error || "Export thất bại.");
    } catch {
      setErr("Không đọc được trạng thái job.");
    }
  };

  const download = async () => {
    if (!jobId) return;
    setErr("");
    try {
      const res = await api.get<Blob>(`exports/jobs/${jobId}/download`, { responseType: "blob" });
      const blob = res.data instanceof Blob ? res.data : new Blob([res.data as unknown as BlobPart]);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = job?.fileName || "export.xlsx";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setErr("Tải file thất bại.");
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Xuất báo cáo tổng hợp (XLSX)</h1>
      <p className="text-sm text-gray-600">
        Job chạy nền; có Redis thì trạng thái bền hơn — không có vẫn chạy trong bộ nhớ server. Socket báo{" "}
        <code className="rounded bg-gray-100 px-1">export:ready</code> khi xong.
      </p>
      {err ? <p className="text-sm text-red-600">{err}</p> : null}
      {msg ? <p className="text-sm text-green-700">{msg}</p> : null}

      <Card className="p-6">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Kiểu kỳ</label>
            <select
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              value={periodType}
              onChange={(e) => setPeriodType(e.target.value as PeriodType)}
            >
              <option value="calendar_year">Năm dương lịch</option>
              <option value="academic_year">Năm học (vd 2025-2026)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              {periodType === "calendar_year" ? "Năm (số)" : "Giá trị (vd 2025-2026)"}
            </label>
            <input
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              value={periodValue}
              onChange={(e) => setPeriodValue(e.target.value)}
              placeholder={periodType === "calendar_year" ? "2026" : "2025-2026"}
            />
          </div>
          <MotionButton type="submit" variant="primary">
            Tạo file xuất
          </MotionButton>
        </form>
      </Card>

      {jobId ? (
        <Card className="space-y-3 p-6">
          <p className="text-sm text-gray-700">
            Job: <code className="rounded bg-gray-100 px-1">{jobId}</code>
          </p>
          <p className="text-sm">Trạng thái: {job?.status ?? "…"}</p>
          <div className="flex flex-wrap gap-2">
            <MotionButton type="button" variant="secondary" onClick={() => void poll()}>
              Kiểm tra trạng thái
            </MotionButton>
            {job?.status === "done" ? (
              <MotionButton type="button" variant="primary" onClick={() => void download()}>
                Tải XLSX
              </MotionButton>
            ) : null}
          </div>
          <p className="text-xs text-gray-500">Tải xuống qua Bearer token (axios blob).</p>
        </Card>
      ) : null}
    </div>
  );
};

export default ExportReport;
