import { useState, useEffect, useCallback, useMemo } from "react";
import { motion } from "framer-motion";
import { Plus, Search, Edit, Trash2, Eye, Mail, Phone } from "lucide-react";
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
  assignedClasses: string[];
  avatar: string;
}

const Teachers = () => {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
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

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [viewingTeacher, setViewingTeacher] = useState<Teacher | null>(null);

  const subjects = useMemo(() => {
    const set = new Set(teachers.map((t) => t.subject).filter(Boolean));
    return ["Tất cả", ...Array.from(set).sort()];
  }, [teachers]);

  const filteredTeachers = teachers.filter((teacher) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      teacher.name.toLowerCase().includes(q) ||
      teacher.email.toLowerCase().includes(q) ||
      (teacher.teacherCode && teacher.teacherCode.toLowerCase().includes(q));
    const matchesSubject = selectedSubject === "all" || teacher.subject === selectedSubject;
    return matchesSearch && matchesSubject;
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

  const handleSaveTeacher = async (teacherData: Partial<Teacher>) => {
    try {
      if (editingTeacher) {
        await api.patch(`teachers/${editingTeacher.id}`, teacherData);
      } else {
        await api.post("teachers", teacherData);
      }
      await loadTeachers();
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
        <div className="flex flex-col gap-6 md:flex-row">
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
                <p className="mb-2 font-mono text-xs text-gray-500">Mã GV: {teacher.teacherCode}</p>
                <span className="inline-block rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
                  {teacher.subject}
                </span>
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
      >
        <TeacherForm
          key={editingTeacher ? `e-${editingTeacher.id}` : "new"}
          teacher={editingTeacher}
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
            <div className="flex items-center gap-4 border-b border-gray-200 pb-6">
              <img src={viewingTeacher.avatar} alt="" className="h-20 w-20 rounded-full object-cover ring-2 ring-gray-100" />
              <div>
                <h3 className="text-xl font-semibold text-gray-900">{viewingTeacher.name}</h3>
                <p className="font-mono text-sm text-gray-600">Mã GV: {viewingTeacher.teacherCode}</p>
                <p className="text-gray-600">Giáo viên môn {viewingTeacher.subject}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="text-sm text-gray-600">Ngày sinh</label>
                <p className="font-medium text-gray-900">
                  {new Date(viewingTeacher.dateOfBirth).toLocaleDateString("vi-VN")}
                </p>
              </div>
              <div>
                <label className="text-sm text-gray-600">Giới tính</label>
                <p className="font-medium text-gray-900">{viewingTeacher.gender}</p>
              </div>
              <div>
                <label className="text-sm text-gray-600">Email</label>
                <p className="font-medium text-gray-900">{viewingTeacher.email}</p>
              </div>
              <div>
                <label className="text-sm text-gray-600">Số điện thoại</label>
                <p className="font-medium text-gray-900">{viewingTeacher.phone}</p>
              </div>
              <div className="col-span-2">
                <label className="text-sm text-gray-600">Trình độ</label>
                <p className="font-medium text-gray-900">{viewingTeacher.qualifications}</p>
              </div>
              <div className="col-span-2">
                <label className="text-sm text-gray-600">Địa chỉ</label>
                <p className="font-medium text-gray-900">{viewingTeacher.address}</p>
              </div>
              <div className="col-span-2">
                <label className="text-sm text-gray-600">Lớp phụ trách</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {viewingTeacher.assignedClasses.map((cls, idx) => (
                    <span key={idx} className="rounded-full bg-primary/10 px-3 py-1 text-sm text-primary">
                      {cls}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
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
