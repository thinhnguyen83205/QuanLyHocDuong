import { useEffect, useState } from "react";
import { useParams, Link } from "react-router";
import axios from "axios";
import { api } from "../../lib/api";
import { MotionButton } from "../components/MotionButton";
import { Card } from "../components/Card";

interface PublicTeacher {
  valid: boolean;
  isSchoolTeacher: boolean;
  message?: string;
  teacherCode?: string;
  name?: string;
  dateOfBirth?: string | null;
  gender?: string | null;
  roleTitle?: string;
  subject?: string;
  workStatusLabel?: string;
  avatarUrl?: string | null;
  checkedInToday?: boolean;
}

const TeacherPublic = () => {
  const { teacherCode: rawParam } = useParams();
  const teacherCode = rawParam ? decodeURIComponent(rawParam) : "";
  const [data, setData] = useState<PublicTeacher | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkMsg, setCheckMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErr(null);
    api
      .get<PublicTeacher>(`public/teacher/${encodeURIComponent(teacherCode)}`)
      .then(({ data: d }) => {
        if (!cancelled) setData(d);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        let msg = "Không tải được dữ liệu.";
        if (axios.isAxiosError(e)) {
          if (e.code === "ERR_NETWORK" || e.message === "Network Error") {
            msg =
              "Không kết nối được API. Nếu đang mở bằng IP (vd. từ điện thoại), hãy chạy backend trên máy và dùng cùng Wi‑Fi; trang này gọi /api/v1 qua proxy Vite.";
          } else {
            const apiErr = e.response?.data as { error?: string } | undefined;
            if (apiErr?.error) msg = apiErr.error;
          }
        }
        setErr(msg);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [teacherCode]);

  const canTryCheckIn = typeof localStorage.getItem("accessToken") === "string" && localStorage.getItem("accessToken") !== "";

  const handleCheckIn = async () => {
    if (!data?.teacherCode) return;
    setChecking(true);
    setCheckMsg(null);
    try {
      await api.post("teachers/check-in", { teacherCode: data.teacherCode });
      setCheckMsg("Đã ghi nhận điểm danh.");
      setData((prev) => (prev ? { ...prev, checkedInToday: true } : prev));
    } catch (e: unknown) {
      const msg =
        typeof e === "object" && e !== null && "response" in e
          ? (e as { response?: { data?: { error?: string } } }).response?.data?.error
          : null;
      setCheckMsg(msg || "Không ghi nhận được (cần đăng nhập quản trị / giáo viên).");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 px-4 py-10">
      <div className="mx-auto max-w-lg">
        <p className="mb-6 text-center">
          <Link to="/login" className="text-sm text-primary hover:underline">
            Đăng nhập hệ thống
          </Link>
        </p>

        <Card hover={false} className="overflow-hidden !p-0 shadow-lg">
          {loading ? (
            <div className="p-10 text-center text-gray-600">Đang tải…</div>
          ) : err ? (
            <div className="p-10 text-center text-red-600">{err}</div>
          ) : data && !data.valid ? (
            <div className="p-10 text-center">
              <p className="text-lg font-semibold text-gray-900">Không xác minh được</p>
              <p className="mt-2 text-sm text-gray-600">
                {data.message || "Mã không khớp hồ sơ giáo viên của trường."}
              </p>
            </div>
          ) : data?.valid ? (
            <>
              <div className="bg-gradient-to-r from-primary to-indigo-600 px-6 py-8 text-center text-white">
                <div className="mx-auto mb-4 h-24 w-24 overflow-hidden rounded-full border-4 border-white/30 bg-white/10">
                  {data.avatarUrl ? (
                    <img src={data.avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : null}
                </div>
                <h1 className="text-xl font-bold">{data.name}</h1>
                <p className="mt-1 font-mono text-sm opacity-90">{data.teacherCode}</p>
                <span className="mt-3 inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-medium">
                  Giáo viên trong hệ thống
                </span>
              </div>
              <div className="space-y-4 px-6 py-6">
                <div>
                  <p className="text-xs uppercase tracking-wide text-gray-500">Ngày sinh</p>
                  <p className="font-medium text-gray-900">
                    {data.dateOfBirth
                      ? new Date(data.dateOfBirth + "T12:00:00").toLocaleDateString("vi-VN")
                      : "—"}
                  </p>
                </div>
                {data.gender ? (
                  <div>
                    <p className="text-xs uppercase tracking-wide text-gray-500">Giới tính</p>
                    <p className="font-medium text-gray-900">{data.gender}</p>
                  </div>
                ) : null}
                <div>
                  <p className="text-xs uppercase tracking-wide text-gray-500">Chức vụ / môn</p>
                  <p className="font-medium text-gray-900">{data.roleTitle}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-gray-500">Trạng thái công tác</p>
                  <p className="font-medium text-gray-900">{data.workStatusLabel}</p>
                </div>
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-900">
                  Thẻ này xác nhận <strong>{data.name}</strong> là giáo viên được quản lý trong phần mềm (mã{" "}
                  <span className="font-mono">{data.teacherCode}</span>). Không dùng để đăng nhập.
                </div>
                {data.checkedInToday ? (
                  <p className="text-center text-sm font-medium text-emerald-700">Đã có điểm danh trong ngày hôm nay.</p>
                ) : null}
                {canTryCheckIn ? (
                  <div className="border-t border-gray-100 pt-4">
                    <MotionButton
                      type="button"
                      variant="primary"
                      className="w-full"
                      disabled={checking || data.checkedInToday}
                      onClick={() => void handleCheckIn()}
                    >
                      {data.checkedInToday ? "Đã điểm danh" : "Ghi nhận điểm danh hôm nay"}
                    </MotionButton>
                    {checkMsg ? <p className="mt-2 text-center text-sm text-gray-600">{checkMsg}</p> : null}
                    <p className="mt-2 text-center text-[11px] text-gray-500">
                      Chỉ tài khoản quản trị hoặc giáo viên đã đăng nhập mới ghi được điểm danh.
                    </p>
                  </div>
                ) : (
                  <p className="text-center text-xs text-gray-500">
                    Đăng nhập để ghi nhận điểm danh khi cần.
                  </p>
                )}
              </div>
            </>
          ) : null}
        </Card>
      </div>
    </div>
  );
};

export default TeacherPublic;
