import { useState, useEffect, useRef, useMemo, type FormEvent, type ChangeEvent } from "react";
import { api } from "../../lib/api";
import { MotionButton } from "./MotionButton";

const FALLBACK_CLASS_NAMES = ["10A1", "10A2", "10B1", "11B2", "12A3"];
const defaultIntakeYear = new Date().getFullYear();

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
  workStatus?: "TEACHING" | "ON_LEAVE";
  isDepartmentHead?: boolean;
  departmentSubject?: string;
  assignedClasses: string[];
  accountStatus?: "ACTIVE" | "BANNED" | "DELETED";
}

interface TeacherFormProps {
  teacher: Teacher | null;
  subjectOptions?: string[];
  onSave: (data: Partial<Teacher> | FormData) => void;
  onCancel: () => void;
}

const TeacherForm = ({ teacher, subjectOptions = [], onSave, onCancel }: TeacherFormProps) => {
  const [formData, setFormData] = useState({
    name: teacher?.name || "",
    email: teacher?.email || "",
    phone: teacher?.phone || "",
    subject: teacher?.subject || "Toán",
    dateOfBirth: teacher?.dateOfBirth || "",
    gender: teacher?.gender || "Nam",
    address: teacher?.address || "",
    qualifications: teacher?.qualifications || "",
    departmentRole: teacher?.isDepartmentHead ? "HEAD" : "TEACHER",
    departmentSubject: teacher?.departmentSubject || "",
    workStatus: teacher?.workStatus || "TEACHING",
    assignedClasses: teacher?.assignedClasses || [],
    accountStatus: teacher?.accountStatus || "ACTIVE",
    cccd: "",
    intakeYear: defaultIntakeYear,
    majorCode: "CNTT",
  });
  const [classNames, setClassNames] = useState<string[]>(FALLBACK_CLASS_NAMES);
  const [files, setFiles] = useState({
    bachelorDegree: null as File | null,
    masterDegree: null as File | null,
    phdDegree: null as File | null,
    idCardFront: null as File | null,
    idCardBack: null as File | null,
    avatar: null as File | null,
  });
  const [previewUrls, setPreviewUrls] = useState({
    bachelorDegree: null as string | null,
    masterDegree: null as string | null,
    phdDegree: null as string | null,
    idCardFront: null as string | null,
    idCardBack: null as string | null,
    avatar: null as string | null,
  });
  const [viewer, setViewer] = useState<{ url: string; name: string } | null>(null);
  const fileInputRefs = useRef<Partial<Record<keyof typeof files, HTMLInputElement | null>>>({});

  useEffect(() => {
    let cancelled = false;
    api
      .get<string[]>("meta/class-names")
      .then(({ data }) => {
        if (!cancelled && Array.isArray(data) && data.length > 0) setClassNames(data);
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
      departmentRole: teacher?.isDepartmentHead ? "HEAD" : "TEACHER",
      departmentSubject: teacher?.departmentSubject || "",
      workStatus: teacher?.workStatus || "TEACHING",
      assignedClasses: teacher?.assignedClasses || [],
      accountStatus: teacher?.accountStatus || "ACTIVE",
      cccd: "",
      intakeYear: defaultIntakeYear,
      majorCode: "CNTT",
    });
    setFiles({
      bachelorDegree: null,
      masterDegree: null,
      phdDegree: null,
      idCardFront: null,
      idCardBack: null,
      avatar: null,
    });
  }, [teacher]);

  useEffect(() => {
    const next = {
      bachelorDegree: null as string | null,
      masterDegree: null as string | null,
      phdDegree: null as string | null,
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

  const defaultSubjects = [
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
  const subjects = useMemo(() => {
    const merged = [...defaultSubjects, ...subjectOptions, formData.subject, formData.departmentSubject].filter(Boolean);
    return Array.from(new Set(merged.map((s) => String(s).trim()).filter(Boolean)));
  }, [subjectOptions, formData.subject, formData.departmentSubject]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const payload: Record<string, string | number | boolean | string[]> = {
      ...formData,
      isDepartmentHead: formData.departmentRole === "HEAD",
      departmentSubject: formData.departmentRole === "HEAD" ? formData.departmentSubject : "",
      intakeYear: formData.intakeYear,
      majorCode: formData.majorCode,
      cccd: formData.cccd,
    };
    if (teacher) {
      delete payload.cccd;
      delete payload.intakeYear;
      delete payload.majorCode;
    }
    const hasFiles = Object.values(files).some(Boolean);
    if (!hasFiles) {
      onSave(payload);
      return;
    }
    const fd = new FormData();
    fd.append("name", formData.name);
    if (teacher) {
      fd.append("email", formData.email);
    }
    fd.append("cccd", formData.cccd);
    fd.append("intakeYear", String(formData.intakeYear));
    fd.append("majorCode", formData.majorCode);
    fd.append("phone", formData.phone);
    fd.append("subject", formData.subject);
    fd.append("dateOfBirth", formData.dateOfBirth);
    fd.append("gender", formData.gender);
    fd.append("address", formData.address);
    fd.append("qualifications", formData.qualifications);
    fd.append("isDepartmentHead", String(formData.departmentRole === "HEAD"));
    fd.append("departmentSubject", formData.departmentRole === "HEAD" ? formData.departmentSubject : "");
    fd.append("workStatus", formData.workStatus);
    fd.append("accountStatus", formData.accountStatus);
    formData.assignedClasses.forEach((cls) => fd.append("assignedClasses", cls));
    if (files.bachelorDegree) fd.append("bachelorDegree", files.bachelorDegree);
    if (files.masterDegree) fd.append("masterDegree", files.masterDegree);
    if (files.phdDegree) fd.append("phdDegree", files.phdDegree);
    if (files.idCardFront) fd.append("idCardFront", files.idCardFront);
    if (files.idCardBack) fd.append("idCardBack", files.idCardBack);
    if (files.avatar) fd.append("avatar", files.avatar);
    onSave(fd);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === "intakeYear") {
      const n = parseInt(value, 10);
      setFormData({ ...formData, intakeYear: Number.isFinite(n) ? n : defaultIntakeYear });
      return;
    }
    if (name === "cccd") {
      setFormData({ ...formData, cccd: value.replace(/\D/g, "").slice(0, 12) });
      return;
    }
    if (name === "majorCode") {
      setFormData({
        ...formData,
        majorCode: value.toUpperCase().replace(/[^A-Za-z]/g, "").slice(0, 4),
      });
      return;
    }
    setFormData({ ...formData, [name]: value });
  };

  const handleClassToggle = (className: string) => {
    setFormData({
      ...formData,
      assignedClasses: formData.assignedClasses.includes(className)
        ? formData.assignedClasses.filter((c) => c !== className)
        : [...formData.assignedClasses, className],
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
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
        <p className="text-sm font-medium text-gray-800">Thông tin cơ bản</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label className="mb-2 block text-sm font-medium text-gray-700">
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

        {teacher ? (
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Email đăng nhập <span className="text-red-500">*</span>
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
        ) : (
          <div className="col-span-2 rounded-xl border border-amber-100 bg-amber-50/90 px-3 py-2 text-sm text-amber-950">
            Email trường và mã GV (GV+YY+ngành+4 số) được tạo tự động. Đăng nhập bằng email + mật khẩu mặc định là số
            CCCD — QR thẻ chỉ để nhận diện, không dùng đăng nhập.
          </div>
        )}

        {!teacher ? (
          <>
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                CCCD / CMND <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="cccd"
                inputMode="numeric"
                autoComplete="off"
                value={formData.cccd}
                onChange={handleChange}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 font-mono outline-none focus:ring-2 focus:ring-primary/25"
                placeholder="9 hoặc 12 chữ số"
                required
                minLength={9}
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Năm vào ngành / tuyển dụng <span className="text-red-500">*</span>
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
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Mã ngành (4 chữ A–Z) <span className="text-red-500">*</span>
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
                title="Đúng 4 chữ cái Latin (A–Z)"
              />
            </div>
          </>
        ) : null}

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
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
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Vai trò chuyên môn <span className="text-red-500">*</span>
          </label>
          <select
            name="departmentRole"
            value={formData.departmentRole}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            required
          >
            <option value="TEACHER">Giáo viên bộ môn</option>
            <option value="HEAD">Trưởng bộ môn</option>
          </select>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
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
        {formData.departmentRole === "HEAD" ? (
          <div className="col-span-2">
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Trưởng bộ môn môn <span className="text-red-500">*</span>
            </label>
            <select
              name="departmentSubject"
              value={formData.departmentSubject}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
              required
            >
              <option value="">Chọn môn phụ trách bộ môn</option>
              {subjects.map((subject) => (
                <option key={`head-${subject}`} value={subject}>
                  {subject}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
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
          <label className="mb-2 block text-sm font-medium text-gray-700">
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
          <label className="mb-2 block text-sm font-medium text-gray-700">Trình độ</label>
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
          <label className="mb-2 block text-sm font-medium text-gray-700">Địa chỉ</label>
          <textarea
            name="address"
            value={formData.address}
            onChange={handleChange}
            rows={2}
            className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
          />
        </div>
      </div>

      <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
        <p className="text-sm font-medium text-gray-800">Trạng thái</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Trạng thái công tác <span className="text-red-500">*</span>
          </label>
          <select
            name="workStatus"
            value={formData.workStatus}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            required
          >
            <option value="TEACHING">Đang giảng dạy</option>
            <option value="ON_LEAVE">Bảo lưu / tạm nghỉ</option>
          </select>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Trạng thái tài khoản <span className="text-red-500">*</span>
          </label>
          <select
            name="accountStatus"
            value={formData.accountStatus}
            onChange={handleChange}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
            required
          >
            <option value="ACTIVE">Hoạt động</option>
            <option value="BANNED">Bị ban</option>
            <option value="DELETED">Đã xóa tài khoản</option>
          </select>
        </div>
      </div>

      <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
        <p className="text-sm font-medium text-gray-800">Lớp chủ nhiệm / phụ trách</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <div className="grid max-h-52 grid-cols-2 gap-2 overflow-y-auto rounded-lg border border-gray-200 bg-gray-50 p-4 sm:grid-cols-3 md:grid-cols-4">
            {classNames.map((className) => (
              <label key={className} className="flex cursor-pointer items-center gap-2">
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

      <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
        <p className="text-sm font-medium text-gray-800">Hồ sơ tải lên (Đại học/Thạc sĩ/Tiến sĩ, CCCD)</p>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="block min-h-[4rem] rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-sm text-gray-700">
          <span className="mb-2 block font-medium text-gray-800">Bằng Đại học</span>
          <input
            ref={(el) => {
              fileInputRefs.current.bachelorDegree = el;
            }}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            className="w-full text-sm"
            onChange={setFile("bachelorDegree")}
          />
          {renderFilePreview("bachelorDegree", files.bachelorDegree)}
        </div>
        <div className="block min-h-[4rem] rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-sm text-gray-700">
          <span className="mb-2 block font-medium text-gray-800">Bằng Thạc sĩ</span>
          <input
            ref={(el) => {
              fileInputRefs.current.masterDegree = el;
            }}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            className="w-full text-sm"
            onChange={setFile("masterDegree")}
          />
          {renderFilePreview("masterDegree", files.masterDegree)}
        </div>
        <div className="block min-h-[4rem] rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-sm text-gray-700">
          <span className="mb-2 block font-medium text-gray-800">Bằng Tiến sĩ</span>
          <input
            ref={(el) => {
              fileInputRefs.current.phdDegree = el;
            }}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            className="w-full text-sm"
            onChange={setFile("phdDegree")}
          />
          {renderFilePreview("phdDegree", files.phdDegree)}
        </div>
        <div className="block min-h-[4rem] rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-sm text-gray-700">
          <span className="mb-2 block font-medium text-gray-800">CCCD mặt trước</span>
          <input
            ref={(el) => {
              fileInputRefs.current.idCardFront = el;
            }}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            className="w-full text-sm"
            onChange={setFile("idCardFront")}
          />
          {renderFilePreview("idCardFront", files.idCardFront)}
        </div>
        <div className="block min-h-[4rem] rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-sm text-gray-700">
          <span className="mb-2 block font-medium text-gray-800">CCCD mặt sau</span>
          <input
            ref={(el) => {
              fileInputRefs.current.idCardBack = el;
            }}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            className="w-full text-sm"
            onChange={setFile("idCardBack")}
          />
          {renderFilePreview("idCardBack", files.idCardBack)}
        </div>
        <div className="block min-h-[4rem] rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-sm text-gray-700">
          <span className="mb-2 block font-medium text-gray-800">Ảnh đại diện</span>
          <input
            ref={(el) => {
              fileInputRefs.current.avatar = el;
            }}
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            className="w-full text-sm"
            onChange={setFile("avatar")}
          />
          {renderFilePreview("avatar", files.avatar)}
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

export default TeacherForm;
