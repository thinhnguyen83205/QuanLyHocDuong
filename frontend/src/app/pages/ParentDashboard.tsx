import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Users } from "lucide-react";
import { Card } from "../components/Card";
import { api } from "../../lib/api";

interface MyStudent {
  linkId: number;
  relation: string | null;
  isPrimary: boolean;
  student: {
    id: number;
    name: string;
    studentCode: string;
    classId: number | null;
    className: string | null;
    grade: number | null;
  };
}

interface MyProfile {
  id: number;
  fullName: string;
  phone: string;
  students: MyStudent[];
}

const ParentDashboard = () => {
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get<MyProfile>("parents/me");
        if (!cancelled) setProfile(data);
      } catch {
        if (!cancelled) setError("Không tải được danh sách con — kiểm tra tài khoản đã liên kết học sinh chưa.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div className="max-w-xl">
        <p className="text-sm text-red-600">{error}</p>
      </div>
    );
  }

  if (!profile) {
    return <p className="text-sm text-gray-500">Đang tải…</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">Xin chào, {profile.fullName}</h2>
        <p className="text-sm text-gray-600">SĐT: {profile.phone}</p>
      </div>

      <Card className="p-6">
        <div className="mb-4 flex items-center gap-2">
          <Users className="h-5 w-5 text-indigo-600" />
          <h3 className="font-medium text-gray-900">Con em được liên kết</h3>
        </div>
        {profile.students.length === 0 ? (
          <p className="text-sm text-gray-600">
            Chưa có học sinh nào. Vui lòng nhờ quản trị liên kết tài khoản của bạn với mã học sinh.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {profile.students.map((s) => (
              <motion.li
                key={s.linkId}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div>
                  <p className="font-medium text-gray-900">{s.student.name}</p>
                  <p className="text-sm text-gray-600">
                    Mã: {s.student.studentCode}
                    {s.student.className ? ` · Lớp: ${s.student.className}` : ""}
                    {s.relation ? ` · ${s.relation}` : ""}
                  </p>
                </div>
              </motion.li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};

export default ParentDashboard;
