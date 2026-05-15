import { useState, useEffect, useCallback, useMemo } from "react";
import { Link } from "react-router";
import { Plus, Search, Edit, Trash2, Eye, Mail, Phone, Printer } from "lucide-react";
import Modal from "../components/Modal";
import TeacherForm from "../components/TeacherForm";
import { Card } from "../components/Card";
import { MotionButton } from "../components/MotionButton";
import { api } from "../../lib/api";
import { alertApiError } from "../../lib/httpError";

import type { Teacher, WorkStatus } from "@/types";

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
  const [workStatusSavingIds, setWorkStatusSavingIds] = useState<Set<number>>(() => new Set());

  const subjects = useMemo(() => {
    const set = new Set([...subjectOptions, ...teachers.map((t) => t.subject)].filter(Boolean));
    return ["Tất cả", ...Array.from(set).sort()];
  }, [teachers, subjectOptions]);

  const filteredTeachers = teachers.filter((teacher) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      teacher.name.toLowerCase().includes(q) ||
      teacher.email.toLowerCase().includes(q) ||
      teacher.subject.toLowerCase().includes(q);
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

  const patchTeacherWorkStatus = async (teacherId: number, workStatus: WorkStatus) => {
    setWorkStatusSavingIds((prev) => new Set(prev).add(teacherId));
    try {
      await api.patch(`teachers/${teacherId}`, { workStatus });
      await loadTeachers();
    } catch (err) {
      alertApiError(err, "Không cập nhật được trạng thái công tác.", "Công tác");
    } finally {
      setWorkStatusSavingIds((prev) => {
        const next = new Set(prev);
        next.delete(teacherId);
        return next;
      });
    }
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
    <div className="flex w-full min-w-0 flex-col gap-6">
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
        <div className="flex flex-col gap-6 md:flex-row md:flex-wrap md:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Tìm theo tên, email, môn…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 outline-none transition-shadow focus:border-primary/40 focus:ring-2 focus:ring-primary/25"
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
            <option value="all">Mọi trạng thái tài khoản</option>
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
            <option value="ON_LEAVE">Nghỉ dạy</option>
          </select>
        </div>
      </Card>

      <ul className="flex w-full min-w-0 flex-col gap-3">
        {filteredTeachers.map((teacher) => {
          const acc = teacher.accountStatus || "ACTIVE";
          const work = teacher.workStatus || "TEACHING";
          return (
            <li key={teacher.id}>
              <article className="flex flex-col gap-3 rounded-xl border border-gray-200/90 bg-white p-4 shadow-sm transition-[box-shadow,border-color] hover:border-primary/25 hover:shadow-md sm:flex-row sm:items-center sm:gap-4">
                <div className="flex min-w-0 flex-1 gap-3">
                  <img
                    src={teacher.avatar || "https://placehold.co/112x112/e2e8f0/64748b?text=GV"}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-gray-100"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <h3 className="truncate text-base font-semibold text-gray-900">{teacher.name}</h3>
                      <span className="shrink-0 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                        {teacher.subject}
                      </span>
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
                      {teacher.isDepartmentHead ? (
                        <span className="rounded bg-violet-50 px-1.5 py-0.5 font-medium text-violet-800">
                          Trưởng BM {teacher.departmentSubject || teacher.subject}
                        </span>
                      ) : (
                        <span>Giáo viên bộ môn</span>
                      )}
                      <span className="text-gray-300">·</span>
                      {acc === "DELETED" ? (
                        <span className="text-gray-600">Đã xóa TK</span>
                      ) : acc === "BANNED" ? (
                        <span className="text-rose-700">Bị ban</span>
                      ) : (
                        <span className="text-emerald-700">Hoạt động</span>
                      )}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <label htmlFor={`work-${teacher.id}`} className="text-xs font-medium text-gray-500">
                        Công tác
                      </label>
                      <select
                        id={`work-${teacher.id}`}
                        value={work}
                        disabled={acc === "DELETED" || workStatusSavingIds.has(teacher.id)}
                        onChange={(e) => {
                          const v = e.target.value as WorkStatus;
                          if (v === work) return;
                          void patchTeacherWorkStatus(teacher.id, v);
                        }}
                        className="min-w-[10.5rem] rounded-lg border border-gray-200 bg-white py-1.5 pl-2 pr-7 text-xs font-medium text-gray-800 outline-none focus:border-primary/45 focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <option value="TEACHING">Đang giảng dạy</option>
                        <option value="ON_LEAVE">Nghỉ dạy</option>
                      </select>
                    </div>
                    <div className="mt-2 space-y-1 text-sm text-gray-600">
                      <div className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                        <span className="truncate">{teacher.email}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                        <span className="truncate">{teacher.phone || "—"}</span>
                      </div>
                    </div>
                    {teacher.assignedClasses.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {teacher.assignedClasses.slice(0, 6).map((cls, idx) => (
                          <span
                            key={idx}
                            className="rounded-md border border-gray-200/80 bg-gray-50 px-1.5 py-0.5 text-[11px] font-medium text-gray-700"
                          >
                            {cls}
                          </span>
                        ))}
                        {teacher.assignedClasses.length > 6 ? (
                          <span className="self-center text-[11px] text-gray-400">
                            +{teacher.assignedClasses.length - 6}
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <p className="mt-2 text-[11px] text-gray-400">Chưa gán lớp phụ trách</p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-row items-center justify-between gap-3 border-t border-gray-100 pt-3 sm:flex-col sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                  {teacher.qrCodeUrl ? (
                    <img
                      src={teacher.qrCodeUrl}
                      alt=""
                      className="h-12 w-12 rounded-md border border-gray-200 bg-white p-0.5 object-contain"
                    />
                  ) : (
                    <span className="hidden text-[10px] text-amber-700 sm:block sm:max-w-[4.5rem] sm:text-center">
                      Chưa có QR
                    </span>
                  )}
                  <div className="flex items-center gap-1">
                    <Link
                      to={`/teachers/${teacher.id}/card`}
                      target="_blank"
                      rel="noreferrer"
                      title="In thẻ"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-900"
                    >
                      <Printer className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      title="Xem nhanh"
                      onClick={() => handleViewTeacher(teacher)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-900"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Sửa"
                      onClick={() => handleEditTeacher(teacher)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-primary/25 bg-primary/5 text-primary transition-colors hover:bg-primary/10"
                    >
                      <Edit className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Xóa"
                      onClick={() => handleDeleteTeacher(teacher.id)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-100 text-red-600 transition-colors hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </ul>

      {filteredTeachers.length === 0 ? (
        <Card hover={false} className="py-12 text-center">
          <p className="text-gray-500">Không tìm thấy giáo viên nào</p>
        </Card>
      ) : null}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingTeacher ? "Sửa giáo viên" : "Thêm giáo viên"}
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
        title="Chi tiết giáo viên"
      >
        {viewingTeacher && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <img
                src={viewingTeacher.avatar || "https://placehold.co/128x128/e2e8f0/64748b?text=GV"}
                alt=""
                className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-gray-100"
              />
              <div className="min-w-0 flex-1">
                <h3 className="text-lg font-semibold text-gray-900">{viewingTeacher.name}</h3>
                <p className="mt-0.5 break-all text-sm text-gray-600">{viewingTeacher.email}</p>
                <p className="mt-2 text-sm text-gray-700">
                  {viewingTeacher.isDepartmentHead
                    ? `Trưởng bộ môn ${viewingTeacher.departmentSubject || viewingTeacher.subject}`
                    : `Giáo viên — ${viewingTeacher.subject}`}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-center rounded-lg border border-gray-200 bg-gray-50/90 p-2 sm:items-stretch">
                <p className="mb-1.5 text-center text-[10px] font-medium uppercase tracking-wide text-gray-500">QR</p>
                {viewingTeacher.qrCodeUrl ? (
                  <img
                    src={viewingTeacher.qrCodeUrl}
                    alt=""
                    className="mx-auto h-24 w-24 rounded-md border border-white bg-white p-0.5 object-contain"
                  />
                ) : (
                  <p className="max-w-[10rem] text-center text-[11px] text-amber-800">Chưa có ảnh QR.</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-lg border border-gray-100 bg-gray-50/80 px-3 py-2">
                <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">Ngày sinh</p>
                <p className="mt-0.5 text-sm font-medium text-gray-900">
                  {new Date(viewingTeacher.dateOfBirth).toLocaleDateString("vi-VN")}
                </p>
              </div>
              <div className="rounded-lg border border-gray-100 bg-gray-50/80 px-3 py-2">
                <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">Giới tính</p>
                <p className="mt-0.5 text-sm font-medium text-gray-900">{viewingTeacher.gender}</p>
              </div>
              <div className="rounded-lg border border-gray-100 bg-gray-50/80 px-3 py-2 sm:col-span-2">
                <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">Số điện thoại</p>
                <p className="mt-0.5 text-sm font-medium text-gray-900">{viewingTeacher.phone}</p>
              </div>
              <div className="rounded-lg border border-gray-100 bg-gray-50/80 px-3 py-2 sm:col-span-2">
                <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">Trình độ</p>
                <p className="mt-0.5 text-sm font-medium text-gray-900">{viewingTeacher.qualifications || "—"}</p>
              </div>
              <div className="rounded-lg border border-gray-100 bg-gray-50/80 px-3 py-2 sm:col-span-2">
                <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">Địa chỉ</p>
                <p className="mt-0.5 text-sm font-medium text-gray-900">{viewingTeacher.address || "—"}</p>
              </div>
              <div className="rounded-lg border border-gray-100 bg-gray-50/80 px-3 py-2 sm:col-span-2">
                <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">Lớp phụ trách</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {viewingTeacher.assignedClasses.length ? (
                    viewingTeacher.assignedClasses.map((cls, idx) => (
                      <span key={idx} className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                        {cls}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-gray-500">—</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-gray-100 pt-4">
              <Link
                to={`/teachers/${viewingTeacher.id}/card`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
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
