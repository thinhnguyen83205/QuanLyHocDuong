import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";
import { api } from "../../lib/api";
import { extractApiErrorMessage } from "../../lib/httpError";

interface AppealRow {
  id: number;
  scoreEntryId: number;
  reason: string;
  status: string;
  reviewNote?: string | null;
  adjustedScore?: number | null;
  scoreEntry?: {
    id: number;
    scoreValue: number;
    scoreType: string;
    academicYear: string;
    studentId?: number;
  };
}

const GradeAppeals = () => {
  const [role, setRole] = useState("");
  const [items, setItems] = useState<AppealRow[]>([]);
  const [scoreEntryId, setScoreEntryId] = useState("");
  const [reason, setReason] = useState("");
  const [reviewNote, setReviewNote] = useState<Record<number, string>>({});
  const [adjusted, setAdjusted] = useState<Record<number, string>>({});
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const r = localStorage.getItem("userRole") || "";
    setRole(r);
    try {
      const { data } = await api.get<{ items: AppealRow[] }>("grade-appeals");
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch {
      setItems([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onUpd = () => void load();
    window.addEventListener("qlh:grade-appeal", onUpd);
    return () => window.removeEventListener("qlh:grade-appeal", onUpd);
  }, [load]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    const id = Number(scoreEntryId);
    if (!Number.isInteger(id) || id < 1) {
      setErr("Nhập id bản ghi điểm (ScoreEntry).");
      return;
    }
    try {
      await api.post("grade-appeals", { scoreEntryId: id, reason: reason.trim() });
      setMsg("Đã gửi phúc khảo.");
      setScoreEntryId("");
      setReason("");
      await load();
    } catch (ex: unknown) {
      setErr(extractApiErrorMessage(ex) || "Gửi thất bại.");
    }
  };

  const review = async (id: number, status: "APPROVED" | "REJECTED") => {
    setErr("");
    try {
      const adjRaw = adjusted[id];
      const adj =
        status === "APPROVED" && adjRaw != null && String(adjRaw).trim() !== "" ? Number(adjRaw) : undefined;
      await api.patch(`grade-appeals/${id}/review`, {
        status,
        reviewNote: reviewNote[id] || undefined,
        ...(Number.isFinite(adj) ? { adjustedScore: adj } : {}),
      });
      window.dispatchEvent(new CustomEvent("qlh:grade-appeal"));
      await load();
    } catch (ex: unknown) {
      setErr(extractApiErrorMessage(ex) || "Duyệt thất bại.");
    }
  };

  const canCreate = role === "STUDENT" || role === "PARENT";
  const canReview = role === "TEACHER" || role === "ADMIN" || role === "BGH";
  const appealReasonTemplate = [
    "Kính gửi Ban giám hiệu/Giáo viên bộ môn,",
    "Em (hoặc phụ huynh) đề nghị phúc khảo điểm cho bản ghi ScoreEntry đã nhập ở trên.",
    "Lý do: Em/PH cho rằng điểm hiện tại chưa phản ánh đúng kết quả làm bài.",
    "Kính mong Nhà trường kiểm tra lại bài làm, thang điểm và kết quả chấm.",
    "Em/PH xin cam kết thông tin là đúng sự thật và chịu trách nhiệm về nội dung đã gửi.",
    "Xin chân thành cảm ơn.",
  ].join("\n");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Phúc khảo điểm</h1>
      {err ? <p className="text-sm text-red-600">{err}</p> : null}
      {msg ? <p className="text-sm text-green-700">{msg}</p> : null}

      {canCreate ? (
        <Card className="p-6">
          <h2 className="mb-3 font-medium text-gray-900">Gửi đơn</h2>
          <form onSubmit={create} className="space-y-3">
            <input
              className="w-full rounded border px-3 py-2 text-sm"
              placeholder="ID ScoreEntry (số)"
              value={scoreEntryId}
              onChange={(e) => setScoreEntryId(e.target.value)}
            />
            <textarea
              className="w-full rounded border px-3 py-2 text-sm"
              rows={3}
              placeholder="Lý do (≥ 5 ký tự)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <MotionButton type="submit" variant="primary">
              Gửi
            </MotionButton>
          </form>

          <div className="mt-4 rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-medium text-gray-800">Đơn mẫu phúc khảo điểm</h3>
              <MotionButton
                type="button"
                variant="secondary"
                className="!py-1 text-xs"
                onClick={() => setReason(appealReasonTemplate)}
              >
                Dùng mẫu này
              </MotionButton>
            </div>
            <pre className="whitespace-pre-wrap text-xs leading-relaxed text-gray-700">
              {appealReasonTemplate}
            </pre>
          </div>
        </Card>
      ) : null}

      <Card className="p-6">
        <h2 className="mb-3 font-medium text-gray-900">Danh sách</h2>
        {items.length === 0 ? (
          <p className="text-sm text-gray-600">Không có đơn.</p>
        ) : (
          <ul className="space-y-4">
            {items.map((a) => (
              <li key={a.id} className="rounded-lg border border-gray-200 p-4 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <span>
                    Đơn #{a.id} · ScoreEntry #{a.scoreEntryId}
                    {a.scoreEntry ? ` · Điểm hiện: ${a.scoreEntry.scoreValue}` : ""}
                  </span>
                  <span className="font-medium text-amber-800">{a.status}</span>
                </div>
                <p className="mt-2 text-gray-800">{a.reason}</p>
                {a.reviewNote ? <p className="mt-1 text-gray-600">Phản hồi: {a.reviewNote}</p> : null}
                {canReview && a.status === "PENDING" ? (
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <input
                      className="w-28 rounded border px-2 py-1 text-xs"
                      placeholder="Điểm mới"
                      value={adjusted[a.id] ?? ""}
                      onChange={(e) => setAdjusted((p) => ({ ...p, [a.id]: e.target.value }))}
                    />
                    <input
                      className="min-w-[160px] flex-1 rounded border px-2 py-1 text-xs"
                      placeholder="Ghi chú duyệt"
                      value={reviewNote[a.id] ?? ""}
                      onChange={(e) => setReviewNote((p) => ({ ...p, [a.id]: e.target.value }))}
                    />
                    <MotionButton type="button" variant="primary" className="!py-1 text-xs" onClick={() => void review(a.id, "APPROVED")}>
                      Duyệt + điểm
                    </MotionButton>
                    <MotionButton type="button" variant="ghost" className="!py-1 text-xs" onClick={() => void review(a.id, "REJECTED")}>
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

export default GradeAppeals;
