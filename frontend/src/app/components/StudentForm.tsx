import { useState, useEffect, type FormEvent, type ChangeEvent } from "react";
import { api } from "../../lib/api";
import { MotionButton } from "./MotionButton";

/** Khớp seed backend — dùng khi chưa gọi được API */
const FALLBACK_CLASS_NAMES = ["10A1", "10A2", "10B1", "11B2", "12A3"];

interface Student {
  id: number;
  studentCode?: string;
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
}

interface StudentFormProps {
  student: Student | null;
  onSave: (data: Partial<Student>) => void;
  onCancel: () => void;
}

const StudentForm = ({ student, onSave, onCancel }: StudentFormProps) => {
  const defaultYear = new Date().getFullYear();
  const [formData, setFormData] = useState({
    name: student?.name || "",
    dateOfBirth: student?.dateOfBirth || "",
    gender: student?.gender || "Nam",
    address: student?.address || "",
    phone: student?.phone || "",
    email: student?.email || "",
    className: student?.className || "10A1",
    parentName: student?.parentName || "",
    parentPhone: student?.parentPhone || "",
    intakeYear: student?.intakeYear ?? defaultYear,
    majorCode: (student?.majorCode || "CNTT").toUpperCase().slice(0, 4),
  });

  const [classNames, setClassNames] = useState<string[]>(FALLBACK_CLASS_NAMES);

  useEffect(() => {
    let cancelled = false;
    api
      .get<string[]>("meta/class-names")
      .then(({ data }) => {
        if (cancelled) return;
        if (Array.isArray(data) && data.length > 0) {
          setClassNames(data);
          setFormData((prev) =>
            data.includes(prev.className) ? prev : { ...prev, className: data[0] }
          );
        }
      })
      .catch(() => {
        if (!cancelled) setClassNames(FALLBACK_CLASS_NAMES);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const y = new Date().getFullYear();
    setFormData({
      name: student?.name || "",
      dateOfBirth: student?.dateOfBirth || "",
      gender: student?.gender || "Nam",
      address: student?.address || "",
      phone: student?.phone || "",
      email: student?.email || "",
      className: student?.className || "10A1",
      parentName: student?.parentName || "",
      parentPhone: student?.parentPhone || "",
      intakeYear: student?.intakeYear ?? y,
      majorCode: (student?.majorCode || "CNTT").toUpperCase().slice(0, 4),
    });
  }, [student]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === "intakeYear") {
      const n = parseInt(value, 10);
      setFormData({ ...formData, intakeYear: Number.isFinite(n) ? n : formData.intakeYear });
      return;
    }
    if (name === "majorCode") {
      setFormData({ ...formData, majorCode: value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4) });
      return;
    }
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        {student?.studentCode ? (
          <div className="col-span-2">
            <label className="mb-2 block text-sm font-medium text-gray-700">Mã học sinh</label>
            <input
              type="text"
              readOnly
              value={student.studentCode}
              className="w-full cursor-not-allowed rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 font-mono text-sm text-gray-800"
            />
          </div>
        ) : null}
        {!student ? (
          <>
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Năm nhập học <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="intakeYear"
                min={1990}
                max={2100}
                value={formData.intakeYear}
                onChange={handleChange}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 font-mono text-sm outline-none focus:ring-2 focus:ring-primary/25"
                required
              />
              <p className="mt-1 text-xs text-gray-500">Dùng cho 2 số YY trong mã (VD: 2026 → 26).</p>
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Mã ngành (4 chữ) <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="majorCode"
                inputMode="text"
                autoCapitalize="characters"
                maxLength={4}
                value={formData.majorCode}
                onChange={handleChange}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 font-mono text-sm uppercase outline-none focus:ring-2 focus:ring-primary/25"
                placeholder="CNTT"
                required
                pattern="[A-Za-z]{4}"
                title="Đúng 4 chữ cái A–Z"
              />
            </div>
          </>
        ) : null}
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
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Lớp <span className="text-red-500">*</span>
          </label>
          <select
            name="className"
            value={formData.className}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            required
          >
            {classNames.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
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
            placeholder="student@school.edu.vn"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Số điện thoại
          </label>
          <input
            type="tel"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            placeholder="0901234567"
          />
        </div>

        <div className="col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Địa chỉ
          </label>
          <textarea
            name="address"
            value={formData.address}
            onChange={handleChange}
            rows={2}
            className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Họ tên phụ huynh
          </label>
          <input
            type="text"
            name="parentName"
            value={formData.parentName}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            placeholder="Nguyễn Văn Cha"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            SĐT phụ huynh
          </label>
          <input
            type="tel"
            name="parentPhone"
            value={formData.parentPhone}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            placeholder="0912345678"
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
        <MotionButton type="button" variant="secondary" onClick={onCancel}>
          Hủy
        </MotionButton>
        <MotionButton type="submit" variant="primary">
          {student ? "Cập nhật" : "Thêm mới"}
        </MotionButton>
      </div>
    </form>
  );
};

export default StudentForm;
