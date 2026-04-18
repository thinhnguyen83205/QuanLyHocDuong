import { useCallback, useEffect, useState } from "react";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";
import { api } from "../../lib/api";

interface LeaveRow {
  id: number;
  studentId: number;
  startDate: string;
  endDate: string | null;
  reason: string;
  status: string;
  student?: { id: number; name: string; studentCode: string; classId: number | null };
  parent?: { id: number; fullName: string; phone: string; user?: { email: string } };
}

const LeaveInbox = () => {
  const [items, setItems] = useState<LeaveRow[]>([]);
  const [filter, setFilter] = useState<"" | "PENDING">("PENDING");
  const [note, setNote] = useState<Record<number, string>>({});
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    setErr("");
    try {
      const q = filter ? `?status=${filter}` : "";
      const { data } = await api.get<{ items: LeaveRow[] }>(`leave-requests${q}`);
      setItems(data.items || []);
    } catch {
      setErr("Không tải được danh sách đơn.");
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const review = async (id: number, status: "APPROVED" | "REJECTED") => {
    setErr("");
    try {
      await api.patch(`leave-requests/${id}/review`, {
        status,
        rejectNote: status === "REJECTED" ? note[id] || undefined : undefined,
      });
      await load();
    } catch (ex: unknown) {
      const m =
        typeof ex === "object" && ex && "response" in ex
          ? String((ex as { response?: { data?: { message?: string } } }).response?.data?.message || "")
          : "";
      setErr(m || "Duyệt thất bại.");
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-gray-900">Đơn xin nghỉ (GVCN / Admin)</h2>
        <select
          className="rounded-md border border-gray-300 px-2 py-1 text-sm"
          value={filter}
          onChange={(e) => setFilter(e.target.value as "" | "PENDING")}
        >
          <option value="PENDING">Chờ duyệt</option>
          <option value="">Tất cả</option>
        </select>
      </div>
      {err ? <p className="text-sm text-red-600">{err}</p> : null}

      <Card className="p-4">
        {items.length === 0 ? (
          <p className="text-sm text-gray-600">Không có đơn.</p>
        ) : (
          <ul className="space-y-4">
            {items.map((r) => (
              <li key={r.id} className="rounded-lg border border-gray-200 p-4">
                <div className="flex flex-wrap justify-between gap-2 text-sm">
                  <div>
                    <p className="font-medium text-gray-900">
                      {r.student?.name} ({r.student?.studentCode})
                    </p>
                    <p className="text-gray-600">
                      {r.startDate}
                      {r.endDate && r.endDate !== r.startDate ? ` — ${r.endDate}` : ""}
                    </p>
                    <p className="mt-1 text-gray-700">{r.reason}</p>
                    {r.parent ? (
                      <p className="mt-1 text-xs text-gray-500">
                        PH: {r.parent.fullName} · {r.parent.phone}
                        {r.parent.user?.email ? ` · ${r.parent.user.email}` : ""}
                      </p>
                    ) : null}
                  </div>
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
                {r.status === "PENDING" ? (
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <MotionButton type="button" variant="primary" className="!py-1.5 text-sm" onClick={() => review(r.id, "APPROVED")}>
                      Duyệt
                    </MotionButton>
                    <input
                      className="min-w-[180px] flex-1 rounded border border-gray-300 px-2 py-1.5 text-sm"
                      placeholder="Lý do từ chối (tuỳ chọn)"
                      value={note[r.id] || ""}
                      onChange={(e) => setNote((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    />
                    <MotionButton type="button" variant="ghost" className="!py-1.5 text-sm" onClick={() => review(r.id, "REJECTED")}>
                      Từ chối
                    </MotionButton>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};

export default LeaveInbox;
