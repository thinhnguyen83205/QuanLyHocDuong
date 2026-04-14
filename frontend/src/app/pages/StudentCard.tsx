import { useEffect, useState, useCallback } from "react";
import { Link, useParams } from "react-router";
import { Printer } from "lucide-react";
import { api } from "../../lib/api";
import { StudentQrThumb } from "../components/StudentQrThumb";
import { MotionButton } from "../components/MotionButton";
import { Card } from "../components/Card";

interface CardStudent {
  id: number;
  studentCode: string;
  name: string;
  dateOfBirth: string;
  gender: string;
  className: string;
  email: string;
}

export default function StudentCard() {
  const { id } = useParams<{ id: string }>();
  const [student, setStudent] = useState<CardStudent | null>(undefined);
  const sid = id ? Number(id) : NaN;

  const load = useCallback(async () => {
    if (!Number.isFinite(sid)) {
      setStudent(null);
      return;
    }
    try {
      const { data } = await api.get<CardStudent>(`students/${sid}`);
      setStudent(data);
    } catch {
      setStudent(null);
    }
  }, [sid]);

  useEffect(() => {
    void load();
  }, [load]);

  if (student === undefined) {
    return <p className="text-sm text-gray-600">Đang tải…</p>;
  }
  if (!student) {
    return (
      <Card hover={false}>
        <p className="text-gray-700">Không tìm thấy học sinh.</p>
        <Link to="/students" className="mt-4 inline-block text-primary hover:underline">
          ← Quay lại danh sách
        </Link>
      </Card>
    );
  }

  return (
    <div className="student-card-print flex flex-col gap-6">
      <div className="no-print flex flex-wrap items-center gap-3">
        <MotionButton type="button" variant="primary" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          In thẻ
        </MotionButton>
        <Link
          to="/students"
          className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Quay lại
        </Link>
      </div>

      <div className="mx-auto w-full max-w-md rounded-2xl border-2 border-gray-200 bg-white p-8 shadow-lg print:border-gray-400 print:shadow-none">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Thẻ học sinh</p>
          <h1 className="mt-2 text-2xl font-bold text-gray-900">{student.name}</h1>
          <p className="mt-1 font-mono text-sm text-gray-600">{student.studentCode}</p>
        </div>

        <div className="mt-6 flex justify-center">
          <StudentQrThumb
            studentId={student.id}
            className="h-44 w-44 rounded-xl border-2 border-gray-100 bg-white object-contain p-2 print:border-gray-300"
          />
        </div>
        <p className="mt-2 text-center text-xs text-gray-500">
          QR chỉ dùng nhận diện / điểm danh — không dùng đăng nhập
        </p>

        <dl className="mt-8 space-y-2 border-t border-gray-100 pt-6 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Lớp</dt>
            <dd className="font-medium text-gray-900">{student.className || "—"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Ngày sinh</dt>
            <dd className="text-gray-900">{new Date(student.dateOfBirth).toLocaleDateString("vi-VN")}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Giới tính</dt>
            <dd className="text-gray-900">{student.gender}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Email hệ thống</dt>
            <dd className="max-w-[60%] truncate text-right text-gray-700">{student.email}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
