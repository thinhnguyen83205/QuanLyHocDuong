import { useState, useEffect, useCallback, type FormEvent } from "react";
import { motion } from "framer-motion";
import { Plus, Search, Edit, Trash2, BookOpen } from "lucide-react";
import Modal from "../components/Modal";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";
import { api } from "../../lib/api";
import { alertApiError } from "../../lib/httpError";

interface Subject {
  id: number;
  name: string;
  code: string;
  description: string;
  credits: number;
  teacherCount: number;
  color: string;
  grade?: number | null;
  teacherId?: number;
  teacherName?: string;
}

interface TeacherOpt {
  id: number;
  name: string;
}

const Subjects = () => {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);

  const loadSubjects = useCallback(async () => {
    try {
      const { data } = await api.get<Subject[]>("subjects");
      setSubjects(Array.isArray(data) ? data : []);
    } catch {
      setSubjects([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedGrade, setSelectedGrade] = useState<"all" | "10" | "11" | "12">("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [teacherOptions, setTeacherOptions] = useState<TeacherOpt[]>([]);

  useEffect(() => {
    if (!isModalOpen) return;
    let cancelled = false;
    api
      .get<TeacherOpt[]>("teachers")
      .then(({ data }) => {
        if (cancelled || !Array.isArray(data)) return;
        setTeacherOptions(data.map((t) => ({ id: t.id, name: t.name })));
      })
      .catch(() => {
        if (!cancelled) setTeacherOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isModalOpen]);

  const filteredSubjects = subjects.filter((subject) => {
    const matchedSearch =
      subject.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      subject.code.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchedSearch) return false;
    if (selectedGrade === "all") return true;
    return Number(subject.grade) === Number(selectedGrade);
  });

  const groupedSubjects = {
    "10": filteredSubjects.filter((s) => s.grade === 10),
    "11": filteredSubjects.filter((s) => s.grade === 11),
    "12": filteredSubjects.filter((s) => s.grade === 12),
    common: filteredSubjects.filter((s) => s.grade == null),
  };

  const handleAddSubject = () => {
    setEditingSubject(null);
    setIsModalOpen(true);
  };

  const handleEditSubject = (subject: Subject) => {
    setEditingSubject(subject);
    setIsModalOpen(true);
  };

  const handleDeleteSubject = async (id: number) => {
    if (!confirm("Bạn có chắc chắn muốn xóa môn học này?")) return;
    try {
      await api.delete(`subjects/${id}`);
      await loadSubjects();
    } catch {
      alert("Không xóa được (còn TKB / điểm).");
    }
  };

  const handleSaveSubject = async (e: FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);

    const tidRaw = formData.get("teacherId");
    const teacherId = tidRaw ? parseInt(String(tidRaw), 10) : NaN;
    const subjectData = {
      name: formData.get("name") as string,
      code: formData.get("code") as string,
      description: formData.get("description") as string,
      credits: parseInt(formData.get("credits") as string, 10),
      color: (formData.get("color") as string) || "blue",
      grade: Number(formData.get("grade") as string),
    };

    try {
      if (editingSubject) {
        const patch: Record<string, unknown> = { ...subjectData };
        if (Number.isFinite(teacherId)) patch.teacherId = teacherId;
        await api.patch(`subjects/${editingSubject.id}`, patch);
      } else {
        if (!Number.isFinite(teacherId)) {
          alert("Chọn giáo viên phụ trách môn.");
          return;
        }
        await api.post("subjects", { ...subjectData, teacherId });
      }
      await loadSubjects();
      setIsModalOpen(false);
    } catch (err) {
      alertApiError(err, "Lưu thất bại — cần giáo viên trong hệ thống và dữ liệu hợp lệ.", "Lưu thất bại");
    }
  };

  const colorOptions = [
    { value: "blue", label: "Xanh dương", class: "bg-blue-500" },
    { value: "green", label: "Xanh lá", class: "bg-green-500" },
    { value: "purple", label: "Tím", class: "bg-purple-500" },
    { value: "pink", label: "Hồng", class: "bg-pink-500" },
    { value: "orange", label: "Cam", class: "bg-orange-500" },
    { value: "teal", label: "Xanh ngọc", class: "bg-teal-500" },
    { value: "yellow", label: "Vàng", class: "bg-yellow-500" },
    { value: "indigo", label: "Chàm", class: "bg-indigo-500" },
  ];

  const getColorClass = (color: string) => {
    const colorMap: Record<string, string> = {
      blue: "bg-blue-500",
      green: "bg-green-500",
      purple: "bg-purple-500",
      pink: "bg-pink-500",
      orange: "bg-orange-500",
      teal: "bg-teal-500",
      yellow: "bg-yellow-500",
      indigo: "bg-indigo-500"
    };
    return colorMap[color] || "bg-gray-500";
  };

  return (
    <div className="flex flex-col gap-6">
      {loading ? <p className="text-sm text-gray-600">Đang tải dữ liệu từ API…</p> : null}
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">Quản lý môn học</h2>
          <p className="mt-1 text-gray-600">Tổng số: {subjects.length} môn học</p>
        </div>
        <MotionButton type="button" variant="primary" onClick={handleAddSubject}>
          <Plus className="h-5 w-5" />
          Thêm môn học
        </MotionButton>
      </div>

      <Card hover={false}>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Tìm kiếm theo tên, mã môn..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 outline-none focus:border-primary/40 focus:ring-2 focus:ring-primary/25"
            />
          </div>
          <select
            value={selectedGrade}
            onChange={(e) => setSelectedGrade(e.target.value as "all" | "10" | "11" | "12")}
            className="w-full rounded-xl border border-gray-200 px-3 py-2.5 outline-none focus:border-primary/40 focus:ring-2 focus:ring-primary/25"
          >
            <option value="all">Tất cả khối</option>
            <option value="10">Khối 10</option>
            <option value="11">Khối 11</option>
            <option value="12">Khối 12</option>
          </select>
        </div>
      </Card>

      {(["10", "11", "12", "common"] as const).map((group) => {
        const list = groupedSubjects[group];
        if (list.length === 0) return null;
        const title =
          group === "common" ? "Môn dùng chung mọi khối" : `Khối ${group}`;
        return (
          <div key={`group-${group}`} className="space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-600">{title}</h3>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {list.map((subject) => (
                <Card key={subject.id} className="!p-0 overflow-hidden">
                  <div className={`${getColorClass(subject.color)} h-2`} />
                  <div className="p-6">
                    <div className="mb-4 flex items-start justify-between">
                      <div className={`${getColorClass(subject.color)} rounded-lg p-3`}>
                        <BookOpen className="h-6 w-6 text-white" />
                      </div>
                      <span className="rounded bg-gray-100 px-2 py-1 text-xs font-medium text-gray-700">
                        {subject.code}
                      </span>
                    </div>

                    <h3 className="mb-2 text-lg font-semibold text-gray-900">{subject.name}</h3>
                    <p className="mb-1 text-xs text-gray-500">GV: {subject.teacherName || "—"}</p>
                    <p className="mb-1 text-xs text-gray-500">
                      Khối: {subject.grade ?? "Dùng chung"}
                    </p>
                    <p className="mb-4 line-clamp-2 text-sm text-gray-600">{subject.description}</p>

                    <div className="mb-4 flex items-center justify-between text-sm">
                      <span className="text-gray-600">
                        <span className="font-medium text-gray-900">{subject.credits}</span> tiết/tuần
                      </span>
                      <span className="text-gray-600">
                        <span className="font-medium text-gray-900">{subject.teacherCount}</span> GV
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <MotionButton
                        type="button"
                        variant="primary"
                        className="flex-1 !bg-primary/10 !py-2 !text-primary !shadow-none hover:!bg-primary/15"
                        onClick={() => handleEditSubject(subject)}
                      >
                        <Edit className="h-4 w-4" />
                        Sửa
                      </MotionButton>
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => handleDeleteSubject(subject.id)}
                        className="rounded-xl border border-red-200 px-3 py-2 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </motion.button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        );
      })}

      {filteredSubjects.length === 0 ? (
        <Card hover={false} className="py-12 text-center">
          <p className="text-gray-500">Không tìm thấy môn học nào</p>
        </Card>
      ) : null}

      {/* Add/Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingSubject ? "Chỉnh sửa môn học" : "Thêm môn học mới"}
        size="md"
      >
        <form onSubmit={handleSaveSubject} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Giáo viên phụ trách <span className="text-red-500">*</span>
            </label>
            <select
              name="teacherId"
              defaultValue={editingSubject?.teacherId != null ? String(editingSubject.teacherId) : ""}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              required={!editingSubject}
            >
              <option value="">-- Chọn giáo viên --</option>
              {teacherOptions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Khối áp dụng <span className="text-red-500">*</span>
            </label>
            <select
              name="grade"
              defaultValue={editingSubject?.grade != null ? String(editingSubject.grade) : "10"}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              required
            >
              <option value="10">Khối 10</option>
              <option value="11">Khối 11</option>
              <option value="12">Khối 12</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Tên môn học <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="name"
              defaultValue={editingSubject?.name || ""}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              placeholder="Toán"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Mã môn <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="code"
              defaultValue={editingSubject?.code || ""}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              placeholder="MATH"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Mô tả
            </label>
            <textarea
              name="description"
              defaultValue={editingSubject?.description || ""}
              rows={3}
              className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              placeholder="Mô tả về môn học..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Số tiết/tuần <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              name="credits"
              defaultValue={editingSubject?.credits || 3}
              min="1"
              max="10"
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Màu sắc <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-4 gap-2">
              {colorOptions.map(option => (
                <label key={option.value} className="flex cursor-pointer items-center gap-2 rounded-xl border border-gray-200 p-2 hover:bg-gray-50">
                  <input
                    type="radio"
                    name="color"
                    value={option.value}
                    defaultChecked={editingSubject?.color === option.value}
                    className="peer sr-only"
                    required
                  />
                  <div className={`h-6 w-6 ${option.class} rounded-full peer-checked:ring-2 peer-checked:ring-primary peer-checked:ring-offset-2`} />
                  <span className="text-xs text-gray-700">{option.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
            <MotionButton type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
              Hủy
            </MotionButton>
            <MotionButton type="submit" variant="primary">
              {editingSubject ? "Cập nhật" : "Thêm mới"}
            </MotionButton>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Subjects;
