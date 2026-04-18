import { useEffect, useMemo, useState } from "react";
import { Card } from "../components/Card";
import { api } from "../../lib/api";
import { MotionButton } from "../components/MotionButton";

interface StudentProfileData {
  id: number;
  studentCode: string;
  intakeYear?: number;
  majorCode?: string;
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

type ProfileTab = "info" | "grades" | "attendance" | "achievements";

interface AchievementItem {
  id: number;
  title: string;
  type: "ACADEMIC" | "COMPETITION" | "SPORT" | "BEHAVIOR";
  level: "SCHOOL" | "DISTRICT" | "PROVINCE" | "NATIONAL";
  reward: string | null;
  year: number;
  issuedDate: string | null;
}

function levelBadgeClass(level: AchievementItem["level"]) {
  if (level === "NATIONAL") return "bg-red-100 text-red-700";
  if (level === "PROVINCE") return "bg-blue-100 text-blue-700";
  if (level === "DISTRICT") return "bg-indigo-100 text-indigo-700";
  return "bg-gray-100 text-gray-700";
}

function levelLabel(level: AchievementItem["level"]) {
  if (level === "NATIONAL") return "Cấp quốc gia";
  if (level === "PROVINCE") return "Cấp tỉnh";
  if (level === "DISTRICT") return "Cấp quận/huyện";
  return "Cấp trường";
}

function isTopAchievement(item: AchievementItem) {
  if (item.level === "NATIONAL") return true;
  if (item.level === "PROVINCE") return true;
  const reward = String(item.reward || "").toLowerCase();
  return reward.includes("nhất") || reward.includes("giải nhất");
}

const StudentProfile = () => {
  const [profile, setProfile] = useState<StudentProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ProfileTab>("info");
  const [yearFilter, setYearFilter] = useState(String(new Date().getFullYear()));
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);
  const [loadingAchievements, setLoadingAchievements] = useState(false);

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

  useEffect(() => {
    if (activeTab !== "achievements") return;
    const y = Number(yearFilter);
    if (!Number.isInteger(y)) return;
    let cancelled = false;
    (async () => {
      setLoadingAchievements(true);
      try {
        const { data } = await api.get<AchievementItem[]>("achievements", {
          params: { year: y },
        });
        if (!cancelled) {
          setAchievements(Array.isArray(data) ? data : []);
        }
      } catch {
        if (!cancelled) setAchievements([]);
      } finally {
        if (!cancelled) setLoadingAchievements(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTab, yearFilter]);

  if (loading) {
    return <p className="text-sm text-gray-500">Đang tải hồ sơ học sinh…</p>;
  }
  if (!profile) {
    return <p className="text-sm text-red-600">Không tải được hồ sơ học sinh.</p>;
  }

  const getSchoolYearRange = (intakeYear?: number, className?: string) => {
    if (intakeYear == null) return null;
    const currentYear = new Date().getFullYear();
    const m = /^(\d{2})/.exec(String(className || "").trim());
    const grade = m ? Number(m[1]) : NaN;

    if (grade >= 10 && grade <= 12) {
      const start = currentYear - (grade - 9);
      return { start, end: start + 3 };
    }

    return { start: intakeYear, end: intakeYear + 3 };
  };

  const topCount = useMemo(() => achievements.filter(isTopAchievement).length, [achievements]);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <Card hover={false}>
        <div className="mb-5 flex items-center gap-4">
          <img src={profile.avatar} alt={profile.name} className="h-16 w-16 rounded-full ring-2 ring-gray-100" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xl font-bold text-gray-900">{profile.name}</h2>
            <p className="text-sm text-gray-600">{profile.studentCode}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("info")}
            className={`rounded-xl px-4 py-2 text-sm font-medium ${activeTab === "info" ? "bg-primary text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}
          >
            Info
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("grades")}
            className={`rounded-xl px-4 py-2 text-sm font-medium ${activeTab === "grades" ? "bg-primary text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}
          >
            Grades
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("attendance")}
            className={`rounded-xl px-4 py-2 text-sm font-medium ${activeTab === "attendance" ? "bg-primary text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}
          >
            Attendance
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("achievements")}
            className={`rounded-xl px-4 py-2 text-sm font-medium ${activeTab === "achievements" ? "bg-primary text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}
          >
            Achievements
          </button>
        </div>
      </Card>

      {activeTab === "info" ? (
        <Card hover={false}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-gray-500">Khóa học</p>
              <p className="text-sm text-gray-900">
                {profile.intakeYear
                  ? (() => {
                      const range = getSchoolYearRange(profile.intakeYear, profile.className);
                      return range ? `${range.start} - ${range.end}` : "—";
                    })()
                  : "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Ngành học</p>
              <p className="text-sm text-gray-900">{profile.majorCode || "—"}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Lớp đang học</p>
              <p className="text-sm text-gray-900">{profile.className || "—"}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Mã học sinh</p>
              <p className="text-sm font-mono text-gray-900">{profile.studentCode || "—"}</p>
            </div>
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
      ) : null}

      {activeTab === "grades" ? (
        <Card hover={false}>
          <p className="text-sm text-gray-600">Vui lòng xem chi tiết ở màn Điểm số để theo dõi bảng điểm từng môn.</p>
        </Card>
      ) : null}

      {activeTab === "attendance" ? (
        <Card hover={false}>
          <p className="text-sm text-gray-600">Dữ liệu chuyên cần hiển thị theo ngày tại các màn điểm danh/lớp học.</p>
        </Card>
      ) : null}

      {activeTab === "achievements" ? (
        <>
          <Card hover={false}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-gray-800">Thành tích học sinh</p>
                <p className="text-xs text-gray-500">Lọc theo năm học và xem các thành tích nổi bật.</p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  className="w-28 rounded-xl border border-gray-200 px-3 py-2 text-sm font-mono outline-none focus:ring-2 focus:ring-primary/25"
                />
                <MotionButton type="button" variant="secondary" onClick={() => setYearFilter(String(new Date().getFullYear()))}>
                  Năm hiện tại
                </MotionButton>
              </div>
            </div>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {loadingAchievements ? (
              <Card hover={false}>
                <p className="text-sm text-gray-500">Đang tải thành tích...</p>
              </Card>
            ) : achievements.length === 0 ? (
              <Card hover={false} className="sm:col-span-2 lg:col-span-3">
                <p className="text-sm text-gray-500">Không có thành tích trong năm {yearFilter}.</p>
              </Card>
            ) : (
              achievements.map((a) => (
                <Card
                  key={a.id}
                  hover={false}
                  className={isTopAchievement(a) ? "border-2 border-primary/30 bg-gradient-to-br from-primary/5 to-white" : ""}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="line-clamp-2 text-base font-semibold text-gray-900">{a.title}</h3>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${levelBadgeClass(a.level)}`}>
                      {levelLabel(a.level)}
                    </span>
                  </div>
                  <div className="mt-3 space-y-1 text-sm text-gray-600">
                    <p>
                      <span className="text-gray-500">Giải thưởng:</span> {a.reward || "—"}
                    </p>
                    <p>
                      <span className="text-gray-500">Năm:</span> {a.year}
                    </p>
                    <p>
                      <span className="text-gray-500">Ngày cấp:</span> {a.issuedDate || "—"}
                    </p>
                  </div>
                  {isTopAchievement(a) ? (
                    <p className="mt-3 inline-block rounded-lg bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                      Thành tích nổi bật
                    </p>
                  ) : null}
                </Card>
              ))
            )}
          </div>

          {achievements.length > 0 ? (
            <Card hover={false}>
              <p className="text-sm text-gray-600">
                Tổng thành tích: <span className="font-semibold text-gray-900">{achievements.length}</span> | Nổi bật:{" "}
                <span className="font-semibold text-primary">{topCount}</span>
              </p>
            </Card>
          ) : null}
        </>
      ) : null}
    </div>
  );
};

export default StudentProfile;
