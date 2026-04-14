import { useCallback, useEffect, useRef, useState } from "react";
import { Html5QrcodeScanner } from "html5-qrcode";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";
import { api } from "../../lib/api";
import { alertApiError } from "../../lib/httpError";

function todayInputValue() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function AttendanceScan() {
  const [date, setDate] = useState(todayInputValue);
  const [manualCode, setManualCode] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const scanLock = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const dateRef = useRef(date);
  dateRef.current = date;

  const submitCode = useCallback(async (raw: string) => {
    const studentCode = String(raw || "").trim();
    if (!studentCode) return;

    const now = Date.now();
    if (studentCode === scanLock.current.text && now - scanLock.current.at < 2500) {
      return;
    }
    scanLock.current = { text: studentCode, at: now };

    const dateStr = dateRef.current;
    setBusy(true);
    setStatus(null);
    try {
      const { data } = await api.post<{
        studentName?: string;
        studentCode?: string;
        date?: string;
        status?: string;
      }>("attendance/scan", { studentCode, date: dateStr });
      setStatus(
        `Đã điểm danh: ${data.studentName ?? "?"} (${data.studentCode ?? studentCode}) — ${data.date ?? dateStr}`,
      );
    } catch (e) {
      scanLock.current = { text: "", at: 0 };
      alertApiError(e, "Không ghi được điểm danh.", "Lỗi");
    } finally {
      setBusy(false);
    }
  }, []);

  const submitRef = useRef(submitCode);
  submitRef.current = submitCode;

  useEffect(() => {
    const id = "attendance-qr-reader";
    const scanner = new Html5QrcodeScanner(
      id,
      { fps: 10, qrbox: { width: 280, height: 280 }, rememberLastUsedCamera: true },
      false,
    );

    scanner.render(
      (decodedText) => {
        void submitRef.current(decodedText);
      },
      () => {},
    );

    return () => {
      scanner.clear().catch(() => {});
    };
  }, []);

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-900">Điểm danh bằng QR</h2>
        <p className="mt-1 text-gray-600">
          Giáo viên quét mã QR học sinh (mã in trên danh sách). Hệ thống ghi có mặt theo ngày đã chọn.
        </p>
      </div>

      <Card hover={false} className="space-y-4">
        <label className="block text-sm font-medium text-gray-700">
          Ngày điểm danh
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 w-full max-w-xs rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
          />
        </label>

        <div
          id="attendance-qr-reader"
          className="min-h-[320px] w-full overflow-hidden rounded-xl border border-gray-100 bg-gray-50"
        />

        {status ? <p className="text-sm text-emerald-700">{status}</p> : null}
        {busy ? <p className="text-sm text-gray-500">Đang gửi…</p> : null}
      </Card>

      <Card hover={false} className="space-y-3">
        <p className="text-sm font-medium text-gray-800">Hoặc nhập mã học sinh</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="min-w-0 flex-1 text-sm text-gray-600">
            Mã (ví dụ HS…)
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="HSXXXXXX"
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 font-mono uppercase outline-none focus:ring-2 focus:ring-primary/25"
            />
          </label>
          <MotionButton
            type="button"
            variant="primary"
            className="shrink-0"
            disabled={busy || !manualCode.trim()}
            onClick={() => void submitCode(manualCode)}
          >
            Ghi nhận
          </MotionButton>
        </div>
      </Card>
    </div>
  );
}
