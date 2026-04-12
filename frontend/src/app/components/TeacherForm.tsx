import { useState, useEffect, type FormEvent, type ChangeEvent } from "react";
import { api } from "../../lib/api";
import { MotionButton } from "./MotionButton";

const FALLBACK_CLASS_NAMES = ["10A1", "10A2", "10B1", "11B2", "12A3"];

interface Teacher {
  id: number;
  name: string;
  email: string;
  phone: string;
  subject: string;
  dateOfBirth: string;
  gender: string;
  address: string;
  qualifications: string;
  assignedClasses: string[];
}

interface TeacherFormProps {
  teacher: Teacher | null;
  onSave: (data: Partial<Teacher>) => void;
  onCancel: () => void;
}

const TeacherForm = ({ teacher, onSave, onCancel }: TeacherFormProps) => {
  const [formData, setFormData] = useState({
    name: teacher?.name || "",
    email: teacher?.email || "",
    phone: teacher?.phone || "",
    subject: teacher?.subject || "Toán",
    dateOfBirth: teacher?.dateOfBirth || "",
    gender: teacher?.gender || "Nam",
    address: teacher?.address || "",
    qualifications: teacher?.qualifications || "",
    assignedClasses: teacher?.assignedClasses || [],
  });

  const [classNames, setClassNames] = useState<string[]>(FALLBACK_CLASS_NAMES);

  useEffect(() => {
    let cancelled = false;
    api
      .get<string[]>("meta/class-names")
      .then(({ data }) => {
        if (cancelled) return;
        if (Array.isArray(data) && data.length > 0) setClassNames(data);
      })
      .catch(() => {
        if (!cancelled) setClassNames(FALLBACK_CLASS_NAMES);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setFormData({
      name: teacher?.name || "",
      email: teacher?.email || "",
      phone: teacher?.phone || "",
      subject: teacher?.subject || "Toán",
      dateOfBirth: teacher?.dateOfBirth || "",
      gender: teacher?.gender || "Nam",
      address: teacher?.address || "",
      qualifications: teacher?.qualifications || "",
      assignedClasses: teacher?.assignedClasses || [],
    });
  }, [teacher]);

  const subjects = [
    "Toán",
    "Văn",
    "Tiếng Anh",
    "Vật lý",
    "Hóa học",
    "Sinh học",
    "Lịch sử",
    "Địa lý",
    "GDCD",
    "Tin học",
    "Thể dục",
  ];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleClassToggle = (className: string) => {
    setFormData({
      ...formData,
      assignedClasses: formData.assignedClasses.includes(className)
        ? formData.assignedClasses.filter((c) => c !== className)
        : [...formData.assignedClasses, className],
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Họ và tên <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            placeholder="Nguyễn Văn A"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Email <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            placeholder="teacher@school.edu.vn"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Số điện thoại <span className="text-red-500">*</span>
          </label>
          <input
            type="tel"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            placeholder="0901234567"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Môn giảng dạy <span className="text-red-500">*</span>
          </label>
          <select
            name="subject"
            value={formData.subject}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            required
          >
            {subjects.map((subject) => (
              <option key={subject} value={subject}>
                {subject}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Ngày sinh <span className="text-red-500">*</span>
          </label>
          <input
            type="date"
            name="dateOfBirth"
            value={formData.dateOfBirth}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Giới tính <span className="text-red-500">*</span>
          </label>
          <select
            name="gender"
            value={formData.gender}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            required
          >
            <option value="Nam">Nam</option>
            <option value="Nữ">Nữ</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Trình độ</label>
          <input
            type="text"
            name="qualifications"
            value={formData.qualifications}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            placeholder="Cử nhân, Thạc sĩ, Tiến sĩ..."
          />
        </div>

        <div className="col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-2">Địa chỉ</label>
          <textarea
            name="address"
            value={formData.address}
            onChange={handleChange}
            rows={2}
            className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
          />
        </div>

        <div className="col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Lớp chủ nhiệm / phụ trách (theo DB)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 p-4 bg-gray-50 rounded-lg border border-gray-200 max-h-48 overflow-y-auto">
            {classNames.map((className) => (
              <label key={className} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.assignedClasses.includes(className)}
                  onChange={() => handleClassToggle(className)}
                  className="h-4 w-4 rounded text-primary focus:ring-2 focus:ring-primary/25"
                />
                <span className="text-sm text-gray-700">{className}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
        <MotionButton type="button" variant="secondary" onClick={onCancel}>
          Hủy
        </MotionButton>
        <MotionButton type="submit" variant="primary">
          {teacher ? "Cập nhật" : "Thêm mới"}
        </MotionButton>
      </div>
    </form>
  );
};

export default TeacherForm;
