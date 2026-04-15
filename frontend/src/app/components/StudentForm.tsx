import { useState, useEffect, useRef, type FormEvent, type ChangeEvent } from "react";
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
  /** Thêm mới hồ sơ đầy đủ: multipart → POST /students/complete */
  onSaveFull?: (formData: FormData) => void | Promise<void>;
  onCancel: () => void;
}

const defaultIntakeYear = new Date().getFullYear();

const StudentForm = ({ student, onSave, onSaveFull, onCancel }: StudentFormProps) => {
  const [files, setFiles] = useState({
    graduationCertificate: null as File | null,
    birthCertificate: null as File | null,
    idCardFront: null as File | null,
    idCardBack: null as File | null,
    avatar: null as File | null,
  });
  const [previewUrls, setPreviewUrls] = useState({
    graduationCertificate: null as string | null,
    birthCertificate: null as string | null,
    idCardFront: null as string | null,
    idCardBack: null as string | null,
    avatar: null as string | null,
  });
  const [viewer, setViewer] = useState<{ url: string; name: string } | null>(null);
  const fileInputRefs = useRef<Partial<Record<keyof typeof files, HTMLInputElement | null>>>({});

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
    intakeYear: student?.intakeYear ?? defaultIntakeYear,
    majorCode: (student?.majorCode || "CNTT").toUpperCase(),
    cccd: "",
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
      intakeYear: student?.intakeYear ?? defaultIntakeYear,
      majorCode: (student?.majorCode || "CNTT").toUpperCase(),
      cccd: "",
    });
    if (!student) {
      setFiles({
        graduationCertificate: null,
        birthCertificate: null,
        idCardFront: null,
        idCardBack: null,
        avatar: null,
      });
    }
  }, [student]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!student) {
      if (!onSaveFull) {
        alert("Thiếu handler tạo hồ sơ đầy đủ.");
        return;
      }
      const digits = formData.cccd.replace(/\D/g, "");
      if (digits.length !== 9 && digits.length !== 12) {
        alert("CCCD/CMND phải gồm 9 hoặc 12 chữ số.");
        return;
      }
      const fd = new FormData();
      fd.append("name", formData.name.trim());
      fd.append("dateOfBirth", formData.dateOfBirth);
      fd.append("gender", formData.gender);
      fd.append("className", formData.className);
      fd.append("intakeYear", String(formData.intakeYear));
      fd.append("majorCode", formData.majorCode);
      fd.append("cccd", digits);
      if (formData.address) fd.append("address", formData.address);
      if (formData.phone) fd.append("phone", formData.phone);
      if (formData.parentName) fd.append("parentName", formData.parentName);
      if (formData.parentPhone) fd.append("parentPhone", formData.parentPhone);
      if (files.graduationCertificate) fd.append("graduationCertificate", files.graduationCertificate);
      if (files.birthCertificate) fd.append("birthCertificate", files.birthCertificate);
      if (files.idCardFront) fd.append("idCardFront", files.idCardFront);
      if (files.idCardBack) fd.append("idCardBack", files.idCardBack);
      if (files.avatar) fd.append("avatar", files.avatar);
      void onSaveFull(fd);
      return;
    }
    onSave(formData);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === "majorCode") {
      setFormData({ ...formData, majorCode: value.toUpperCase().replace(/[^A-Za-z]/g, "").slice(0, 4) });
      return;
    }
    if (name === "intakeYear") {
      const n = parseInt(value, 10);
      setFormData({ ...formData, intakeYear: Number.isFinite(n) ? n : defaultIntakeYear });
      return;
    }
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const setFile =
    (key: keyof typeof files) => (e: ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0] ?? null;
      setFiles((prev) => ({ ...prev, [key]: f }));
    };

  const clearFile = (key: keyof typeof files) => {
    setFiles((prev) => ({ ...prev, [key]: null }));
    const el = fileInputRefs.current[key];
    if (el) el.value = "";
  };

  const isImageFile = (f: File) => f.type.startsWith("image/");
  const isPdfFile = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);

  const btnSm =
    "shrink-0 rounded-md border border-gray-300 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50";

  const isNewFull = !student;
  const uploadFields: Array<{ key: keyof typeof files; label: string; accept: string }> = [
    { key: "graduationCertificate", label: "Bằng tốt nghiệp", accept: ".pdf,.jpg,.jpeg,.png,.webp" },
    { key: "birthCertificate", label: "Giấy khai sinh", accept: ".pdf,.jpg,.jpeg,.png,.webp" },
    { key: "idCardFront", label: "CCCD mặt trước", accept: ".pdf,.jpg,.jpeg,.png,.webp" },
    { key: "idCardBack", label: "CCCD mặt sau", accept: ".pdf,.jpg,.jpeg,.png,.webp" },
    { key: "avatar", label: "Ảnh đại diện", accept: ".jpg,.jpeg,.png,.webp" },
  ];

  useEffect(() => {
    const next = {
      graduationCertificate: null as string | null,
      birthCertificate: null as string | null,
      idCardFront: null as string | null,
      idCardBack: null as string | null,
      avatar: null as string | null,
    };
    const created: string[] = [];
    (Object.keys(files) as Array<keyof typeof files>).forEach((key) => {
      const f = files[key];
      if (f) {
        const url = URL.createObjectURL(f);
        next[key] = url;
        created.push(url);
      }
    });
    setPreviewUrls(next);
    return () => {
      created.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [files]);

  const renderFilePreview = (key: keyof typeof files, file: File | null) => {
    if (!file) {
      return <span className="mt-1 block text-xs text-gray-500">Chưa chọn tệp</span>;
    }
    const url = previewUrls[key];
    if (!url) {
      return <span className="mt-1 block text-xs text-gray-400">Đang tải xem trước…</span>;
    }

    if (isImageFile(file)) {
      return (
        <div className="mt-2 overflow-hidden rounded-lg border border-gray-200 bg-white">
          <img src={url} alt="" className="h-40 w-full object-contain" />
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
            <p className="min-w-0 flex-1 truncate text-xs text-gray-600">{file.name}</p>
            <div className="flex shrink-0 gap-1">
              <button type="button" className={btnSm} onClick={() => setViewer({ url, name: file.name })}>
                Xem ảnh
              </button>
              <button type="button" className={btnSm} onClick={() => clearFile(key)}>
                Xóa
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (isPdfFile(file)) {
      return (
        <div className="mt-2 overflow-hidden rounded-lg border border-gray-200 bg-white">
          <object data={url} type="application/pdf" title={file.name} className="h-44 w-full border-b border-gray-100 bg-gray-50" />
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
            <p className="min-w-0 flex-1 truncate text-xs text-gray-600">{file.name}</p>
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                className={btnSm}
                onClick={() => window.open(url, "_blank", "noopener,noreferrer")}
              >
                Mở PDF
              </button>
              <button type="button" className={btnSm} onClick={() => clearFile(key)}>
                Xóa
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="mt-2 rounded-lg border border-gray-200 bg-white px-3 py-3">
        <p className="text-xs font-medium text-gray-700">Tệp đính kèm</p>
        <p className="truncate text-xs text-gray-600">{file.name}</p>
        <button type="button" className={`${btnSm} mt-2`} onClick={() => clearFile(key)}>
          Xóa và chọn lại
        </button>
      </div>
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {isNewFull ? (
        <p className="rounded-xl border border-amber-100 bg-amber-50/90 px-3 py-2 text-sm text-amber-950">
          Email và mã học sinh được hệ thống tạo tự động. Mật khẩu đăng nhập mặc định là số CCCD — học sinh phải đổi mật khẩu
          lần đầu.
        </p>
      ) : null}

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
            <p className="mt-1 text-xs text-gray-500">
              Định dạng: HS + 2 số năm nhập + 4 chữ ngành + 4 số (ví dụ HS26CNTT0001)
            </p>
          </div>
        ) : (
          <>
            {isNewFull ? (
              <div className="col-span-2">
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  CCCD / CMND <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="cccd"
                  inputMode="numeric"
                  autoComplete="off"
                  value={formData.cccd}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      cccd: e.target.value.replace(/\D/g, "").slice(0, 12),
                    })
                  }
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 font-mono outline-none focus:ring-2 focus:ring-primary/25"
                  placeholder="9 hoặc 12 chữ số"
                  required={isNewFull}
                />
              </div>
            ) : null}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Năm nhập học <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="intakeYear"
                min={2000}
                max={2099}
                value={formData.intakeYear}
                onChange={handleChange}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 font-mono outline-none focus:ring-2 focus:ring-primary/25"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Mã khóa (4 chữ A–Z) <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="majorCode"
                value={formData.majorCode}
                onChange={handleChange}
                maxLength={4}
                minLength={4}
                placeholder="CNTT"
                className="w-full rounded-xl border border-gray-200 px-3 py-2 font-mono uppercase outline-none focus:ring-2 focus:ring-primary/25"
                required
                title="Đúng 4 chữ cái Latin (A–Z), ví dụ CNTT"
              />
            </div>
          </>
        )}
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

        {!isNewFull ? (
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
        ) : (
          <div className="col-span-2 rounded-xl border border-dashed border-gray-200 bg-gray-50/50 px-3 py-2 text-sm text-gray-600">
            Email trường sẽ có dạng: <span className="font-mono text-gray-800">họ+tên_lót+mãHS@student.edu.vn</span> (tự động sau
            khi lưu).
          </div>
        )}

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
            Họ tên phụ huynh <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="parentName"
            value={formData.parentName}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            placeholder="Nguyễn Văn Cha"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            SĐT phụ huynh <span className="text-red-500">*</span>
          </label>
          <input
            type="tel"
            name="parentPhone"
            value={formData.parentPhone}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            placeholder="0912345678"
            required
          />
        </div>

        {isNewFull ? (
          <>
            <div className="col-span-2 border-t border-gray-100 pt-2">
              <p className="mb-1 text-sm font-medium text-gray-800">Đăng tải hồ sơ (bắt buộc)</p>
              <p className="mb-2 text-xs text-gray-500">Vui lòng tải lên đầy đủ tất cả tệp dưới đây trước khi lưu.</p>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {uploadFields.map((field) => (
                  <div
                    key={field.key}
                    className="block min-h-[4rem] rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-sm text-gray-700 transition-colors hover:border-primary/40 hover:bg-primary/[0.03]"
                  >
                    <span className="mb-2 block font-medium text-gray-800">
                      {field.label} <span className="text-red-500">*</span>
                    </span>
                    <input
                      ref={(el) => {
                        fileInputRefs.current[field.key] = el;
                      }}
                      type="file"
                      accept={field.accept}
                      className="w-full text-sm"
                      onChange={setFile(field.key)}
                      required={isNewFull}
                    />
                    {renderFilePreview(field.key, files[field.key])}
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : null}
      </div>

      <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
        <MotionButton type="button" variant="secondary" onClick={onCancel}>
          Hủy
        </MotionButton>
        <MotionButton type="submit" variant="primary">
          {student ? "Cập nhật" : "Tạo hồ sơ đầy đủ"}
        </MotionButton>
      </div>

      {viewer ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4" onClick={() => setViewer(null)}>
          <div
            className="max-h-[92vh] max-w-[92vw] overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-200 px-4 py-2">
              <p className="truncate text-sm font-medium text-gray-800">{viewer.name}</p>
              <button
                type="button"
                onClick={() => setViewer(null)}
                className="rounded-md border border-gray-300 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                Đóng
              </button>
            </div>
            <img src={viewer.url} alt={viewer.name} className="max-h-[80vh] w-auto max-w-[92vw] object-contain" />
          </div>
        </div>
      ) : null}
    </form>
  );
};

export default StudentForm;
