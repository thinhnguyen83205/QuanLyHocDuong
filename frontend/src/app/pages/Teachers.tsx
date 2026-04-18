import { useState, useEffect, useCallback, useMemo } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router";
import { Plus, Search, Edit, Trash2, Eye, Mail, Phone, Printer } from "lucide-react";
import Modal from "../components/Modal";
import TeacherForm from "../components/TeacherForm";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";
import { api } from "../../lib/api";
import { alertApiError } from "../../lib/httpError";

interface Teacher {
  id: number;
  teacherCode: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  dateOfBirth: string;
  gender: string;
  address: string;
  qualifications: string;
  workStatus?: "TEACHING" | "ON_LEAVE";
  isDepartmentHead?: boolean;
  departmentSubject?: string;
  assignedClasses: string[];
  avatar: string;
  /** Đường dẫn tương đối /uploads/... — QR nhận diện (không dùng đăng nhập) */
  qrCodeUrl?: string | null;
  /** URL đầy đủ trùng nội dung QR — mở trên điện thoại khi cần */
  publicProfileUrl?: string | null;
  accountStatus?: "ACTIVE" | "BANNED" | "DELETED";
  accountActive?: boolean;
}

interface SubjectOption {
  name: string;
}

const Teachers = () => {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [subjectOptions, setSubjectOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const loadTeachers = useCallback(async () => {
    try {
      const { data } = await api.get<Teacher[]>("teachers");
      setTeachers(Array.isArray(data) ? data : []);
    } catch {
      setTeachers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTeachers();
  }, [loadTeachers]);

  const loadSubjectOptions = useCallback(async () => {
    try {
      const { data } = await api.get<SubjectOption[]>("subjects");
      const names = Array.isArray(data) ? data.map((s) => s?.name).filter(Boolean) : [];
      setSubjectOptions(Array.from(new Set(names)));
    } catch {
      setSubjectOptions([]);
    }
  }, []);

  useEffect(() => {
    void loadSubjectOptions();
  }, [loadSubjectOptions]);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState<"all" | "ACTIVE" | "BANNED" | "DELETED">("all");
  const [selectedWorkStatus, setSelectedWorkStatus] = useState<"all" | "TEACHING" | "ON_LEAVE">("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [viewingTeacher, setViewingTeacher] = useState<Teacher | null>(null);

  const subjects = useMemo(() => {
    const set = new Set([...subjectOptions, ...teachers.map((t) => t.subject)].filter(Boolean));
    return ["Tất cả", ...Array.from(set).sort()];
  }, [teachers, subjectOptions]);

  const filteredTeachers = teachers.filter((teacher) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      teacher.name.toLowerCase().includes(q) ||
      teacher.email.toLowerCase().includes(q) ||
      (teacher.teacherCode && teacher.teacherCode.toLowerCase().includes(q));
    const matchesSubject = selectedSubject === "all" || teacher.subject === selectedSubject;
    const st = teacher.accountStatus || "ACTIVE";
    const matchesStatus = selectedStatus === "all" || st === selectedStatus;
    const work = teacher.workStatus || "TEACHING";
    const matchesWork = selectedWorkStatus === "all" || work === selectedWorkStatus;
    return matchesSearch && matchesSubject && matchesStatus && matchesWork;
  });

  const handleAddTeacher = () => {
    setEditingTeacher(null);
    setIsModalOpen(true);
  };

  const handleEditTeacher = (teacher: Teacher) => {
    setEditingTeacher(teacher);
    setIsModalOpen(true);
  };

  const handleDeleteTeacher = async (id: number) => {
    if (!confirm("Bạn có chắc chắn muốn xóa giáo viên này?")) return;
    try {
      await api.delete(`teachers/${id}`);
      await loadTeachers();
    } catch {
      alert("Không xóa được (kiểm tra backend / DB).");
    }
  };

  const handleViewTeacher = (teacher: Teacher) => {
    setViewingTeacher(teacher);
  };

  const handleSaveTeacher = async (teacherData: Partial<Teacher> | FormData) => {
    try {
      if (editingTeacher) {
        await api.patch(`teachers/${editingTeacher.id}`, teacherData);
      } else {
        await api.post("teachers", teacherData);
      }
      await Promise.all([loadTeachers(), loadSubjectOptions()]);
      setIsModalOpen(false);
    } catch (err) {
      alertApiError(err, "Lưu thất bại — kiểm tra dữ liệu và backend.", "Lưu thất bại");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {loading ? <p className="text-sm text-gray-600">Đang tải dữ liệu từ API…</p> : null}

      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">Quản lý giáo viên</h2>
          <p className="mt-1 text-gray-600">Tổng số: {teachers.length} giáo viên</p>
        </div>
        <MotionButton type="button" variant="primary" onClick={handleAddTeacher}>
          <Plus className="h-5 w-5" />
          Thêm giáo viên
        </MotionButton>
      </div>

      <Card hover={false}>
        <div className="flex flex-col gap-6 md:flex-row md:flex-wrap">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Tìm kiếm theo tên, email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 outline-none focus:border-primary/40 focus:ring-2 focus:ring-primary/25"
            />
          </div>
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:ring-2 focus:ring-primary/25 md:min-w-[200px]"
          >
            <option value="all">Tất cả môn</option>
            {subjects.slice(1).map((subject) => (
              <option key={subject} value={subject}>
                {subject}
              </option>
            ))}
          </select>
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value as typeof selectedStatus)}
            className="rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:ring-2 focus:ring-primary/25 md:min-w-[200px]"
          >
            <option value="all">Mọi trạng thái</option>
            <option value="ACTIVE">Hoạt động</option>
            <option value="BANNED">Bị ban</option>
            <option value="DELETED">Đã xóa tài khoản</option>
          </select>
          <select
            value={selectedWorkStatus}
            onChange={(e) => setSelectedWorkStatus(e.target.value as typeof selectedWorkStatus)}
            className="rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:ring-2 focus:ring-primary/25 md:min-w-[220px]"
          >
            <option value="all">Mọi trạng thái công tác</option>
            <option value="TEACHING">Đang giảng dạy</option>
            <option value="ON_LEAVE">Bảo lưu / tạm nghỉ</option>
          </select>
        </div>
      </Card>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filteredTeachers.map((teacher) => (
          <Card key={teacher.id} className="!p-0 overflow-hidden">
            <div className="h-24 bg-gradient-to-r from-primary to-indigo-600" />
            <div className="px-6 pb-6">
              <div className="-mt-12 mb-4 flex justify-center">
                <img
                  src={teacher.avatar}
                  alt=""
                  className="h-24 w-24 rounded-full border-4 border-white object-cover shadow-lg ring-2 ring-gray-100"
                />
              </div>

              <div className="mb-4 text-center">
                <h3 className="mb-1 text-xl font-semibold text-gray-900">{teacher.name}</h3>
                <p className="mb-1 rounded-lg bg-gray-50 px-2 py-1 font-mono text-sm font-semibold tracking-wide text-gray-800">
                  {teacher.teacherCode}
                </p>
                <p className="mb-2 text-[11px] text-gray-500">Mã giáo viên</p>
                {teacher.qrCodeUrl ? (
                  <div className="mx-auto mb-2 flex justify-center">
                    <img
                      src={teacher.qrCodeUrl}
                      alt=""
                      className="h-20 w-20 rounded-lg border border-gray-200 bg-white p-1 object-contain shadow-sm"
                    />
                  </div>
                ) : (
                  <p className="mb-2 text-[11px] text-amber-700">Chưa có file QR trên server</p>
                )}
                {teacher.publicProfileUrl ? (
                  <div className="mb-2 rounded-lg border border-dashed border-amber-200 bg-amber-50/90 px-2 py-2 text-left text-[10px] leading-snug text-amber-950">
                    <p className="font-medium">Mở trên điện thoại (cùng Wi‑Fi):</p>
                    <a
                      href={teacher.publicProfileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 block break-all font-mono text-[10px] text-primary underline"
                    >
                      {teacher.publicProfileUrl}
                    </a>
                    <p className="mt-1 text-[9px] text-amber-900/90">
                      QR chứa đúng link này. Quét bằng điện thoại mà trống: điện thoại không hiểu{" "}
                      <span className="font-mono">localhost</span> — trong{" "}
                      <code className="rounded bg-white/80 px-0.5">backend/.env</code> đặt ví dụ{" "}
                      <code className="rounded bg-white/80 px-0.5">PUBLIC_APP_URL=http://192.168.1.5:5173</code>{" "}
                      (IP Wi‑Fi của máy bạn; cổng Vite mặc định 5173), khởi động lại backend, F5 trang Quản lý GV.
                    </p>
                  </div>
                ) : null}
                <span className="inline-block rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
                  {teacher.subject}
                </span>
                <div className="mt-1">
                  {teacher.isDepartmentHead ? (
                    <span className="inline-block rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-800">
                      Trưởng bộ môn {teacher.departmentSubject || teacher.subject}
                    </span>
                  ) : (
                    <span className="inline-block rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                      Giáo viên bộ môn {teacher.subject}
                    </span>
                  )}
                </div>
                <div className="mt-2">
                  {(teacher.accountStatus || "ACTIVE") === "DELETED" ? (
                    <span className="inline-block rounded-full bg-gray-200 px-2 py-0.5 text-xs font-medium text-gray-700">Đã xóa</span>
                  ) : (teacher.accountStatus || "ACTIVE") === "BANNED" ? (
                    <span className="inline-block rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-800">Bị ban</span>
                  ) : (
                    <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">Hoạt động</span>
                  )}
                </div>
                <div className="mt-1">
                  {teacher.workStatus === "ON_LEAVE" ? (
                    <span className="inline-block rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-800">
                      Bảo lưu / tạm nghỉ
                    </span>
                  ) : (
                    <span className="inline-block rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">
                      Đang giảng dạy
                    </span>
                  )}
                </div>
              </div>

              <div className="mb-4 space-y-2">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Mail className="h-4 w-4 shrink-0 text-gray-400" />
                  <span className="truncate">{teacher.email}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Phone className="h-4 w-4 shrink-0 text-gray-400" />
                  <span>{teacher.phone}</span>
                </div>
              </div>

              <div className="mb-4">
                <p className="mb-2 text-xs text-gray-500">Lớp phụ trách:</p>
                <div className="flex flex-wrap gap-2">
                  {teacher.assignedClasses.map((cls, idx) => (
                    <span key={idx} className="rounded-lg bg-gray-100 px-2 py-0.5 text-xs text-gray-700">
                      {cls}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <Link
                  to={`/teachers/${teacher.id}/card`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                  title="In thẻ GV"
                >
                  <Printer className="h-4 w-4" />
                  Thẻ
                </Link>
                <MotionButton
                  type="button"
                  variant="secondary"
                  className="flex-1 !py-2"
                  onClick={() => handleViewTeacher(teacher)}
                >
                  <Eye className="h-4 w-4" />
                  Xem
                </MotionButton>
                <MotionButton
                  type="button"
                  variant="primary"
                  className="flex-1 !bg-primary/10 !text-primary !shadow-none hover:!bg-primary/15"
                  onClick={() => handleEditTeacher(teacher)}
                >
                  <Edit className="h-4 w-4" />
                  Sửa
                </MotionButton>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleDeleteTeacher(teacher.id)}
                  className="rounded-xl border border-red-200 px-3 py-2 text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </motion.button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {filteredTeachers.length === 0 ? (
        <Card hover={false} className="py-12 text-center">
          <p className="text-gray-500">Không tìm thấy giáo viên nào</p>
        </Card>
      ) : null}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingTeacher ? "Chỉnh sửa giáo viên" : "Thêm giáo viên mới"}
        size="full"
      >
        <TeacherForm
          key={editingTeacher ? `e-${editingTeacher.id}` : "new"}
          teacher={editingTeacher}
          subjectOptions={subjectOptions}
          onSave={handleSaveTeacher}
          onCancel={() => setIsModalOpen(false)}
        />
      </Modal>

      <Modal
        isOpen={viewingTeacher !== null}
        onClose={() => setViewingTeacher(null)}
        title="Thông tin chi tiết giáo viên"
      >
        {viewingTeacher && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-4 border-b border-gray-200 pb-6 sm:flex-row sm:items-start">
              <img src={viewingTeacher.avatar} alt="" className="h-20 w-20 shrink-0 rounded-full object-cover ring-2 ring-gray-100" />
              <div className="min-w-0 flex-1">
                <h3 className="text-xl font-semibold text-gray-900">{viewingTeacher.name}</h3>
                <p className="mt-1 text-xs text-gray-500">Mã giáo viên</p>
                <p className="font-mono text-lg font-semibold tracking-wide text-primary">{viewingTeacher.teacherCode}</p>
                {viewingTeacher.isDepartmentHead ? (
                  <p className="text-gray-600">
                    Trưởng bộ môn {viewingTeacher.departmentSubject || viewingTeacher.subject}
                  </p>
                ) : (
                  <p className="text-gray-600">Giáo viên bộ môn {viewingTeacher.subject}</p>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-center rounded-xl border border-gray-200 bg-gray-50/80 p-3 sm:items-stretch">
                <p className="mb-2 text-center text-xs font-medium text-gray-600">QR nhận diện</p>
                <p className="mb-2 text-center text-[10px] leading-tight text-gray-500">
                  Không dùng để đăng nhập — chỉ hiển thị mã GV
                </p>
                {viewingTeacher.qrCodeUrl ? (
                  <img
                    src={viewingTeacher.qrCodeUrl}
                    alt={`QR ${viewingTeacher.teacherCode}`}
                    className="mx-auto h-36 w-36 rounded-lg border border-white bg-white p-1 object-contain shadow-sm"
                  />
                ) : (
                  <p className="max-w-[140px] text-center text-xs text-amber-800">
                    Chưa có ảnh QR. Thêm giáo viên mới sẽ tự tạo; giáo viên cũ cần chạy seed hoặc cập nhật backend.
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
                <label className="text-xs font-medium uppercase tracking-wide text-gray-500">Ngày sinh</label>
                <p className="mt-1 font-medium text-gray-900">
                  {new Date(viewingTeacher.dateOfBirth).toLocaleDateString("vi-VN")}
                </p>
              </div>
              <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
                <label className="text-xs font-medium uppercase tracking-wide text-gray-500">Giới tính</label>
                <p className="mt-1 font-medium text-gray-900">{viewingTeacher.gender}</p>
              </div>
              <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3 md:col-span-2">
                <label className="text-xs font-medium uppercase tracking-wide text-gray-500">Email</label>
                <p className="mt-1 break-all font-medium text-gray-900">{viewingTeacher.email}</p>
              </div>
              <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
                <label className="text-xs font-medium uppercase tracking-wide text-gray-500">Số điện thoại</label>
                <p className="mt-1 font-medium text-gray-900">{viewingTeacher.phone}</p>
              </div>
              <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
                <label className="text-xs font-medium uppercase tracking-wide text-gray-500">Trình độ</label>
                <p className="mt-1 font-medium text-gray-900">{viewingTeacher.qualifications}</p>
              </div>
              <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3 md:col-span-2">
                <label className="text-xs font-medium uppercase tracking-wide text-gray-500">Địa chỉ</label>
                <p className="mt-1 font-medium text-gray-900">{viewingTeacher.address}</p>
              </div>
              <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3 md:col-span-2">
                <label className="text-xs font-medium uppercase tracking-wide text-gray-500">Lớp phụ trách</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {viewingTeacher.assignedClasses.map((cls, idx) => (
                    <span key={idx} className="rounded-full bg-primary/10 px-3 py-1 text-sm text-primary">
                      {cls}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-gray-200 pt-4">
              <Link
                to={`/teachers/${viewingTeacher.id}/card`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                <Printer className="mr-2 h-4 w-4" />
                In thẻ
              </Link>
              <MotionButton type="button" variant="secondary" onClick={() => setViewingTeacher(null)}>
                Đóng
              </MotionButton>
              <MotionButton
                type="button"
                variant="primary"
                onClick={() => {
                  handleEditTeacher(viewingTeacher);
                  setViewingTeacher(null);
                }}
              >
                Chỉnh sửa
              </MotionButton>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Teachers;
