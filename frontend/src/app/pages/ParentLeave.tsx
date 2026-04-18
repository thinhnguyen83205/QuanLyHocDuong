import { useEffect, useState, type FormEvent } from "react";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";
import { api } from "../../lib/api";

interface MyStudent {
  linkId: number;
  relation: string | null;
  student: { id: number; name: string; studentCode: string; className: string | null };
}

interface MyProfile {
  students: MyStudent[];
}

interface LeaveRow {
  id: number;
  studentId: number;
  startDate: string;
  endDate: string | null;
  session: string | null;
  reason: string;
  status: string;
  student?: { id: number; name: string; studentCode: string };
}

const ParentLeave = () => {
  const [students, setStudents] = useState<MyStudent[]>([]);
  const [items, setItems] = useState<LeaveRow[]>([]);
  const [studentId, setStudentId] = useState<number | "">("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [session, setSession] = useState("");
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = async () => {
    const [{ data: me }, { data: list }] = await Promise.all([
      api.get<MyProfile>("parents/me"),
      api.get<{ items: LeaveRow[] }>("leave-requests"),
    ]);
    setStudents(me.students || []);
    setItems(list.items || []);
    if (me.students?.length && studentId === "") {
      setStudentId(me.students[0].student.id);
    }
  };

  useEffect(() => {
    load().catch(() => setErr("Không tải được dữ liệu."));
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    if (studentId === "" || !startDate || !reason.trim()) {
      setErr("Chọn học sinh, ngày bắt đầu và nhập lý do.");
      return;
    }
    try {
      await api.post("leave-requests", {
        studentId: Number(studentId),
        startDate,
        endDate: endDate || undefined,
        session: session || undefined,
        reason: reason.trim(),
      });
      setMsg("Đã gửi đơn xin nghỉ.");
      setReason("");
      setEndDate("");
      await load();
    } catch (ex: unknown) {
      const m =
        typeof ex === "object" && ex && "response" in ex
          ? String((ex as { response?: { data?: { message?: string } } }).response?.data?.message || "")
          : "";
      setErr(m || "Gửi đơn thất bại.");
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h2 className="text-xl font-semibold text-gray-900">Xin nghỉ có phép</h2>

      <Card className="p-6">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Học sinh</label>
            <select
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              value={studentId === "" ? "" : String(studentId)}
              onChange={(e) => setStudentId(e.target.value ? Number(e.target.value) : "")}
            >
              {students.length === 0 ? <option value="">Chưa có HS liên kết</option> : null}
              {students.map((s) => (
                <option key={s.linkId} value={s.student.id}>
                  {s.student.name} ({s.student.studentCode})
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Từ ngày</label>
              <input
                type="date"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Đến ngày (tuỳ chọn)</label>
              <input
                type="date"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Buổi (tuỳ chọn)</label>
            <input
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              placeholder="VD: Cả ngày, Sáng, Chiều"
              value={session}
              onChange={(e) => setSession(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Lý do</label>
            <textarea
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
          </div>
          {err ? <p className="text-sm text-red-600">{err}</p> : null}
          {msg ? <p className="text-sm text-green-700">{msg}</p> : null}
          <MotionButton type="submit" variant="primary">
            Gửi đơn
          </MotionButton>
        </form>
      </Card>

      <Card className="p-6">
        <h3 className="mb-3 font-medium text-gray-900">Đơn đã gửi</h3>
        {items.length === 0 ? (
          <p className="text-sm text-gray-600">Chưa có đơn.</p>
        ) : (
          <ul className="space-y-3 text-sm">
            {items.map((r) => (
              <li key={r.id} className="rounded-lg border border-gray-100 bg-gray-50/80 px-3 py-2">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium">
                    {r.student?.name ?? "HS"} · {r.startDate}
                    {r.endDate && r.endDate !== r.startDate ? ` → ${r.endDate}` : ""}
                  </span>
                  <span
                    className={
                      r.status === "APPROVED"
                        ? "text-green-700"
                        : r.status === "REJECTED"
                          ? "text-red-600"
                          : "text-amber-700"
                    }
                  >
                    {r.status}
                  </span>
                </div>
                <p className="mt-1 text-gray-600">{r.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};

export default ParentLeave;
