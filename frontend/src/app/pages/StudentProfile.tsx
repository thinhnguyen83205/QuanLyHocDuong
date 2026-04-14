import { useEffect, useState } from "react";
import { Card } from "../components/Card";
import { api } from "../../lib/api";

interface StudentProfileData {
  id: number;
  studentCode: string;
  name: string;
  dateOfBirth: string;
  gender: string;
  address: string;
  phone: string;
  email: string;
  className: string;
  parentName: string;
  parentPhone: string;
  avatar: string;
}

const StudentProfile = () => {
  const [profile, setProfile] = useState<StudentProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get<StudentProfileData>("students/me");
        setProfile(data ?? null);
      } catch {
        setProfile(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return <p className="text-sm text-gray-500">Đang tải hồ sơ học sinh…</p>;
  }
  if (!profile) {
    return <p className="text-sm text-red-600">Không tải được hồ sơ học sinh.</p>;
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Card hover={false}>
        <div className="mb-6 flex items-center gap-4">
          <img src={profile.avatar} alt={profile.name} className="h-16 w-16 rounded-full ring-2 ring-gray-100" />
          <div>
            <h2 className="text-xl font-bold text-gray-900">{profile.name}</h2>
            <p className="text-sm text-gray-600">
              {profile.studentCode} • Lớp {profile.className || "—"}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-gray-500">Ngày sinh</p>
            <p className="text-sm text-gray-900">{profile.dateOfBirth || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Giới tính</p>
            <p className="text-sm text-gray-900">{profile.gender || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Email</p>
            <p className="text-sm text-gray-900">{profile.email || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Số điện thoại</p>
            <p className="text-sm text-gray-900">{profile.phone || "—"}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs text-gray-500">Địa chỉ</p>
            <p className="text-sm text-gray-900">{profile.address || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Phụ huynh</p>
            <p className="text-sm text-gray-900">{profile.parentName || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">SĐT phụ huynh</p>
            <p className="text-sm text-gray-900">{profile.parentPhone || "—"}</p>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default StudentProfile;
