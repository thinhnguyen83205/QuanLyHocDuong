import { useState, useEffect, type FormEvent, type ChangeEvent } from "react";
import { api } from "../../lib/api";
import { MotionButton } from "./MotionButton";

interface Class {
  id: number;
  name: string;
  grade: string;
  teacher: string;
  capacity: number;
  room: string;
}

interface ClassFormProps {
  classData: Class | null;
  onSave: (data: Partial<Class>) => void;
  onCancel: () => void;
}

const ClassForm = ({ classData, onSave, onCancel }: ClassFormProps) => {
  const [formData, setFormData] = useState({
    name: classData?.name || "",
    grade: classData?.grade || "10",
    teacher: classData?.teacher || "",
    capacity: classData?.capacity || 40,
    room: classData?.room || "",
  });

  const [teacherNames, setTeacherNames] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    api
      .get<{ name: string }[]>("teachers")
      .then(({ data }) => {
        if (cancelled || !Array.isArray(data)) return;
        setTeacherNames(data.map((t) => t.name).filter(Boolean));
      })
      .catch(() => {
        if (!cancelled) setTeacherNames([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setFormData({
      name: classData?.name || "",
      grade: classData?.grade || "10",
      teacher: classData?.teacher || "",
      capacity: classData?.capacity || 40,
      room: classData?.room || "",
    });
  }, [classData]);

  const grades = ["10", "11", "12"];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = e.target.name === "capacity" ? parseInt(e.target.value, 10) : e.target.value;
    setFormData({
      ...formData,
      [e.target.name]: value,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Tên lớp <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            placeholder="10A1"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Khối <span className="text-red-500">*</span>
          </label>
          <select
            name="grade"
            value={formData.grade}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            required
          >
            {grades.map((grade) => (
              <option key={grade} value={grade}>
                Khối {grade}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Giáo viên chủ nhiệm <span className="text-red-500">*</span>
          </label>
          <select
            name="teacher"
            value={formData.teacher}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            required
          >
            <option value="">-- Chọn giáo viên (theo dữ liệu hệ thống) --</option>
            {teacherNames.map((teacher) => (
              <option key={teacher} value={teacher}>
                {teacher}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Sức chứa <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            name="capacity"
            value={formData.capacity}
            onChange={handleChange}
            min={20}
            max={50}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            required
          />
        </div>

        <div className="col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Phòng học <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="room"
            value={formData.room}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            placeholder="Phòng 101"
            required
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
        <MotionButton type="button" variant="secondary" onClick={onCancel}>
          Hủy
        </MotionButton>
        <MotionButton type="submit" variant="primary">
          {classData ? "Cập nhật" : "Thêm mới"}
        </MotionButton>
      </div>
    </form>
  );
};

export default ClassForm;
