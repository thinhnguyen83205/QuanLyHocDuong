import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router";
import { Plus, Search, Edit, Trash2, Users, GraduationCap, ChevronRight } from "lucide-react";
import Modal from "../components/Modal";
import ClassForm from "../components/ClassForm";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";
import { api } from "../../lib/api";
import { unwrapData } from "../../lib/apiEnvelope";
import { alertApiError } from "../../lib/httpError";

interface Class {
  id: number;
  name: string;
  grade: string;
  teacher: string;
  homeroomTeacher?: string;
  studentCount: number;
  capacity: number;
  room: string;
}

const Classes = () => {
  const navigate = useNavigate();
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);

  const loadClasses = useCallback(async () => {
    try {
      const { data } = await api.get<unknown>("classes");
      const list = unwrapData<Class[]>(data);
      setClasses(
        Array.isArray(list)
          ? list.map((c) => ({
              ...c,
              grade: String(c.grade),
              homeroomTeacher: c.homeroomTeacher ?? c.teacher,
            }))
          : [],
      );
    } catch {
      setClasses([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedGrade, setSelectedGrade] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<Class | null>(null);

  const grades = ["Tất cả", "10", "11", "12"];

  const filteredClasses = classes.filter((cls) => {
    const matchesSearch =
      cls.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cls.teacher.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesGrade = selectedGrade === "all" || cls.grade === selectedGrade;
    return matchesSearch && matchesGrade;
  });

  const handleAddClass = () => {
    setEditingClass(null);
    setIsModalOpen(true);
  };

  const handleEditClass = (cls: Class) => {
    setEditingClass(cls);
    setIsModalOpen(true);
  };

  const handleDeleteClass = async (id: number) => {
    if (!confirm("Bạn có chắc chắn muốn xóa lớp học này?")) return;
    try {
      await api.delete(`classes/${id}`);
      await loadClasses();
    } catch {
      alert("Không xóa được (còn học sinh / ràng buộc).");
    }
  };

  const handleSaveClass = async (classData: Partial<Class>) => {
    try {
      if (editingClass) {
        await api.patch(`classes/${editingClass.id}`, classData);
      } else {
        await api.post("classes", classData);
      }
      await loadClasses();
      setIsModalOpen(false);
    } catch (err) {
      alertApiError(err, "Lưu thất bại — chọn đúng giáo viên chủ nhiệm từ danh sách.", "Lưu thất bại");
    }
  };

  const getUtilizationColor = (studentCount: number, capacity: number) => {
    const percentage = (studentCount / capacity) * 100;
    if (percentage >= 90) return "text-red-600 bg-red-50";
    if (percentage >= 70) return "text-yellow-600 bg-yellow-50";
    return "text-emerald-600 bg-emerald-50";
  };

  return (
    <div className="flex flex-col gap-6">
      {loading ? <p className="text-sm text-gray-600">Đang tải dữ liệu từ API…</p> : null}

      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">Quản lý lớp học</h2>
          <p className="mt-1 text-gray-600">Tổng số: {classes.length} lớp</p>
        </div>
        <MotionButton type="button" variant="primary" onClick={handleAddClass}>
          <Plus className="h-5 w-5" />
          Thêm lớp học
        </MotionButton>
      </div>

      <Card hover={false}>
        <div className="flex flex-col gap-6 md:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Tìm kiếm theo tên lớp, giáo viên..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 outline-none focus:border-primary/40 focus:ring-2 focus:ring-primary/25"
            />
          </div>
          <select
            value={selectedGrade}
            onChange={(e) => setSelectedGrade(e.target.value)}
            className="rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:ring-2 focus:ring-primary/25 md:min-w-[180px]"
          >
            <option value="all">Tất cả khối</option>
            {grades.slice(1).map((grade) => (
              <option key={grade} value={grade}>
                Khối {grade}
              </option>
            ))}
          </select>
        </div>
      </Card>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filteredClasses.map((cls) => (
          <Card key={cls.id}>
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h3 className="text-xl font-semibold text-gray-900">{cls.name}</h3>
                <p className="text-sm text-gray-500">Khối {cls.grade}</p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${getUtilizationColor(cls.studentCount, cls.capacity)}`}
              >
                {Math.round((cls.studentCount / cls.capacity) * 100)}%
              </span>
            </div>

            <div className="mb-4 space-y-3">
              <div className="rounded-xl border border-gray-100 bg-gray-50/80 px-3 py-2">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Giáo viên chủ nhiệm
                </p>
                <p className="mt-0.5 flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <GraduationCap className="h-4 w-4 shrink-0 text-primary" />
                  {cls.homeroomTeacher ?? cls.teacher}
                </p>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Users className="h-4 w-4 text-gray-400" />
                <span>
                  {cls.studentCount}/{cls.capacity} học sinh
                </span>
              </div>
              <div className="text-sm text-gray-600">
                <span className="font-medium">Phòng học:</span> {cls.room}
              </div>
            </div>

            <div className="mb-4">
              <div className="h-2 w-full rounded-full bg-gray-200">
                <motion.div
                  className={`h-2 rounded-full ${
                    cls.studentCount / cls.capacity >= 0.9
                      ? "bg-red-500"
                      : cls.studentCount / cls.capacity >= 0.7
                        ? "bg-yellow-500"
                        : "bg-emerald-500"
                  }`}
                  initial={{ width: 0 }}
                  animate={{ width: `${(cls.studentCount / cls.capacity) * 100}%` }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <MotionButton
                type="button"
                variant="secondary"
                className="flex-1 min-w-[140px] !justify-center"
                onClick={() => navigate(`/classes/${cls.id}`)}
              >
                <ChevronRight className="h-4 w-4" />
                Chi tiết & điểm danh
              </MotionButton>
              <MotionButton
                type="button"
                variant="primary"
                className="flex-1 !bg-primary/10 !text-primary !shadow-none hover:!bg-primary/15"
                onClick={() => handleEditClass(cls)}
              >
                <Edit className="h-4 w-4" />
                Chỉnh sửa
              </MotionButton>
              <motion.button
                type="button"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => handleDeleteClass(cls.id)}
                className="rounded-xl border border-red-200 px-3 py-2 text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
              </motion.button>
            </div>
          </Card>
        ))}
      </div>

      {filteredClasses.length === 0 ? (
        <Card hover={false} className="py-12 text-center">
          <p className="text-gray-500">Không tìm thấy lớp học nào</p>
        </Card>
      ) : null}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingClass ? "Chỉnh sửa lớp học" : "Thêm lớp học mới"}
        size="md"
      >
        <ClassForm
          key={editingClass ? `e-${editingClass.id}` : "new"}
          classData={editingClass}
          onSave={handleSaveClass}
          onCancel={() => setIsModalOpen(false)}
        />
      </Modal>
    </div>
  );
};

export default Classes;
