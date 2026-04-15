import { useEffect, useState, useCallback } from "react";
import { Link, useParams } from "react-router";
import { Printer } from "lucide-react";
import axios from "axios";
import { api } from "../../lib/api";
import { TeacherQrThumb } from "../components/TeacherQrThumb";
import { MotionButton } from "../components/MotionButton";
import { Card } from "../components/Card";

interface CardTeacher {
  id: number;
  teacherCode: string;
  name: string;
  dateOfBirth: string;
  subject: string;
  avatar?: string;
}

const SCHOOL_NAME = "TRƯỜNG THCS NGUYỄN TRƯỜNG TỘ";
const SCHOOL_ADMIN = "UBND QUẬN ĐỐNG ĐA";
const SCHOOL_SHORT = "NTT";

function currentSchoolYearRange() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const start = m >= 8 ? y : y - 1;
  return { start, end: start + 1 };
}

const CARD_RULES = [
  "Thẻ giáo viên dùng để ra vào trường và xác nhận cán bộ giảng dạy của trường.",
  "Giáo viên phải mang thẻ trong giờ làm việc và các hoạt động tại trường.",
  "Làm mất thẻ phải báo ban giám hiệu hoặc văn phòng để được cấp lại.",
  "Không cho mượn hoặc sử dụng thẻ sai mục đích.",
  "Mã check trên thẻ dùng để xác thực giáo viên trong hệ thống (không dùng đăng nhập).",
];

export default function TeacherCard() {
  const { id } = useParams<{ id: string }>();
  const [teacher, setTeacher] = useState<CardTeacher | null | undefined>(undefined);
  const [loadError, setLoadError] = useState("");
  const tid = id ? Number(id) : NaN;

  const load = useCallback(async () => {
    setLoadError("");
    if (!Number.isFinite(tid)) {
      setTeacher(null);
      setLoadError("ID giáo viên không hợp lệ.");
      return;
    }
    try {
      const { data } = await api.get<CardTeacher>(`teachers/${tid}`);
      setTeacher(data);
    } catch (err) {
      setTeacher(null);
      if (axios.isAxiosError(err)) {
        const msg = (err.response?.data as { error?: string } | undefined)?.error;
        setLoadError(msg || "Không tải được dữ liệu thẻ giáo viên.");
      } else {
        setLoadError("Không tải được dữ liệu thẻ giáo viên.");
      }
    }
  }, [tid]);

  useEffect(() => {
    void load();
  }, [load]);

  if (teacher === undefined) {
    return <p className="text-sm text-gray-600">Đang tải…</p>;
  }
  if (!teacher) {
    return (
      <Card hover={false}>
        <p className="text-gray-700">{loadError || "Không tìm thấy giáo viên."}</p>
        <div className="mt-3 flex items-center gap-3">
          <MotionButton type="button" variant="secondary" onClick={() => void load()}>
            Thử lại
          </MotionButton>
        </div>
        <Link to="/teachers" className="mt-4 inline-block text-primary hover:underline">
          ← Quay lại danh sách
        </Link>
      </Card>
    );
  }

  const birth = new Date(teacher.dateOfBirth);
  const { start: syStart, end: syEnd } = currentSchoolYearRange();

  return (
    <div className="student-card-print flex flex-col gap-6">
      <div className="no-print flex flex-wrap items-center gap-3">
        <MotionButton type="button" variant="primary" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          In thẻ
        </MotionButton>
        <Link
          to="/teachers"
          className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Quay lại
        </Link>
      </div>

      <div className="student-card-canvas mx-auto grid w-full max-w-5xl gap-8 lg:grid-cols-2">
        <div className="card-face overflow-hidden rounded-[20px] border-2 border-gray-300 bg-white shadow-xl print:shadow-none">
          <div className="bg-[#2D3691] px-5 pb-6 pt-4 text-center text-white">
            <p className="text-[11px] font-semibold tracking-wide">{SCHOOL_ADMIN}</p>
            <h2 className="text-[22px] font-bold uppercase leading-tight">{SCHOOL_NAME}</h2>
            <div className="relative mt-3 flex items-center justify-center">
              <div className="z-10 flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-[#21306f] text-2xl font-black">
                {SCHOOL_SHORT}
              </div>
              <div className="absolute top-9 h-6 w-[120%] rounded-t-full border-t-4 border-red-500 bg-white" />
            </div>
          </div>

          <div className="px-6 pb-6 pt-4">
            <p className="text-center text-[34px] font-extrabold uppercase tracking-wide text-red-600">THẺ GIÁO VIÊN</p>
            <div className="mt-4 flex justify-center">
              <div className="w-44 overflow-hidden rounded-xl border-4 border-sky-500 bg-sky-100">
                <img
                  src={teacher.avatar || "https://placehold.co/280x360?text=Ảnh+GV"}
                  alt={teacher.name}
                  className="h-56 w-full object-cover"
                />
              </div>
            </div>

            <div className="mt-4 space-y-1 text-center">
              <h3 className="text-[30px] font-black uppercase leading-tight text-red-600">{teacher.name}</h3>
              <p className="text-xl font-semibold text-gray-800">
                Ngày sinh: <span className="text-[#2D3691]">{birth.toLocaleDateString("vi-VN")}</span>
              </p>
              <p className="text-2xl font-semibold text-gray-800">
                Môn phụ trách: <span className="text-[#2D3691]">{teacher.subject || "—"}</span>
              </p>
              <p className="text-2xl font-semibold text-gray-800">
                Mã giáo viên: <span className="font-mono text-[#2D3691]">{teacher.teacherCode}</span>
              </p>
            </div>

            <div className="mt-5 rounded-md bg-[#2D3691] py-2 text-center text-lg font-bold text-white">
              Năm học: {syStart} - {syEnd}
            </div>
          </div>
        </div>

        <div className="card-face overflow-hidden rounded-[20px] border-2 border-gray-300 bg-white shadow-xl print:shadow-none">
          <div className="bg-[#2D3691] px-5 pb-6 pt-4 text-center text-white">
            <h2 className="text-[20px] font-bold uppercase leading-tight">{SCHOOL_NAME}</h2>
            <p className="text-[26px] font-extrabold uppercase leading-tight">NỘI QUY SỬ DỤNG THẺ</p>
            <div className="relative mt-3 flex items-center justify-center">
              <div className="z-10 flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-[#21306f] text-2xl font-black">
                {SCHOOL_SHORT}
              </div>
              <div className="absolute top-9 h-6 w-[120%] rounded-t-full border-t-4 border-red-500 bg-white" />
            </div>
          </div>

          <div className="px-6 pb-6 pt-4">
            <ol className="list-decimal space-y-2 pl-5 text-lg leading-relaxed text-gray-800">
              {CARD_RULES.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ol>

            <div className="mt-6 rounded-lg border border-gray-300 bg-white p-3">
              <div className="flex items-center justify-center">
                <TeacherQrThumb
                  teacherId={teacher.id}
                  className="h-28 w-28 rounded border border-gray-200 bg-white object-contain p-1"
                />
              </div>
              <p className="mt-2 rounded bg-gray-100 px-2 py-1 text-center font-mono text-sm text-gray-700">
                CHECK-{teacher.teacherCode}
              </p>
              <p className="mt-1 text-center text-xs text-gray-500">
                Quét mã để kiểm tra có phải giáo viên của trường hay không
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
