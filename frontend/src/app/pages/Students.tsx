import { useState, useEffect, useCallback, useRef, type ChangeEvent } from "react";
import { Link } from "react-router";
import { motion } from "framer-motion";
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Eye,
  Filter,
  ListFilter,
  Download,
  Upload,
  KeyRound,
  Printer,
  Undo2,
} from "lucide-react";
import Modal from "../components/Modal";
import StudentForm from "../components/StudentForm";
import { Card } from "../components/Card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/Table";
import { MotionButton } from "../components/MotionButton";
import { api } from "../../lib/api";
import { alertApiError } from "../../lib/httpError";
import { StudentQrThumb } from "../components/StudentQrThumb";

import type { Student } from "@/types";

/** Số ngày còn lại trước khi tự xóa vĩnh viễn (30 ngày kể từ accountDeletedAt). */
function daysUntilPermanentDelete(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  const endMs = t + 30 * 86400000;
  return Math.max(0, Math.ceil((endMs - Date.now()) / 86400000));
}

const Students = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);

  const loadStudents = useCallback(async () => {
    try {
      const { data } = await api.get<Student[]>("students");
      setStudents(Array.isArray(data) ? data : []);
    } catch {
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  useEffect(() => {
    setUserRole(localStorage.getItem("userRole") || "");
  }, []);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedClass, setSelectedClass] = useState("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "studying" | "active" | "locked" | "first" | "onleave" | "deleted" | "banned"
  >("all");
  const [userRole, setUserRole] = useState(() => localStorage.getItem("userRole") || "");
  const [resetTarget, setResetTarget] = useState<Student | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const [classNames, setClassNames] = useState<string[]>([]);

  const getSchoolYearRange = (intakeYear?: number, className?: string) => {
    if (intakeYear == null) return null;
    const currentYear = new Date().getFullYear();
    const m = /^(\d{2})/.exec(String(className || "").trim());
    const grade = m ? Number(m[1]) : NaN;

    if (grade >= 10 && grade <= 12) {
      const start = currentYear - (grade - 9);
      return { start, end: start + 3 };
    }

    return { start: intakeYear, end: intakeYear + 3 };
  };

  useEffect(() => {
    let cancelled = false;
    api
      .get<string[]>("meta/class-names")
      .then(({ data }) => {
        if (cancelled) return;
        if (Array.isArray(data) && data.length > 0) {
          setClassNames(data);
          return;
        }
        const fallback = Array.from(
          new Set(
            students
              .map((s) => String(s.className || "").trim())
              .filter(Boolean),
          ),
        ).sort();
        setClassNames(fallback);
      })
      .catch(() => {
        if (cancelled) return;
        const fallback = Array.from(
          new Set(
            students
              .map((s) => String(s.className || "").trim())
              .filter(Boolean),
          ),
        ).sort();
        setClassNames(fallback);
      });
    return () => {
      cancelled = true;
    };
  }, [students]);

  useEffect(() => {
    if (selectedClass !== "all" && !classNames.includes(selectedClass)) {
      setSelectedClass("all");
    }
  }, [selectedClass, classNames]);

  const filteredStudents = students.filter((student) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      student.name.toLowerCase().includes(q) ||
      student.email.toLowerCase().includes(q) ||
      student.className.toLowerCase().includes(q);
    const matchesClass = selectedClass === "all" || student.className === selectedClass;
    const active = student.accountActive !== false;
    const logged = Boolean(student.hasLoggedIn);
    const accountStatus = student.accountStatus || (active ? "ACTIVE" : "BANNED");
    const studyStatus = student.studyStatus || "STUDYING";
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "studying" && studyStatus === "STUDYING") ||
      (statusFilter === "active" && active && logged) ||
      (statusFilter === "locked" && !active) ||
      (statusFilter === "first" && active && !logged) ||
      (statusFilter === "onleave" && studyStatus === "ON_LEAVE") ||
      (statusFilter === "deleted" && accountStatus === "DELETED") ||
      (statusFilter === "banned" && accountStatus === "BANNED");
    return matchesSearch && matchesClass && matchesStatus;
  });

  const isAdmin = userRole === "ADMIN";
  /** Khớp `PATCH /admin/students/:id/account` — quản trị + BGH */
  const canSoftTrashStudentAccount = userRole === "ADMIN" || userRole === "BGH";

  const submitResetPassword = async () => {
    if (!resetTarget || newPassword.length < 8) {
      alert("Mật khẩu tối thiểu 8 ký tự.");
      return;
    }
    try {
      await api.post("admin/reset-password", { studentId: resetTarget.id, newPassword });
      setResetTarget(null);
      setNewPassword("");
      alert("Đã đặt lại mật khẩu.");
    } catch (err) {
      alertApiError(err, "Không đặt lại được mật khẩu.", "Admin");
    }
  };

  const handleAddStudent = () => {
    setEditingStudent(null);
    setIsModalOpen(true);
  };

  const handleEditStudent = (student: Student) => {
    setEditingStudent(student);
    setIsModalOpen(true);
  };

  const handleDeleteStudent = async (id: number) => {
    if (!confirm("Bạn có chắc chắn muốn xóa hồ sơ học sinh này khỏi hệ thống?")) return;
    try {
      await api.delete(`students/${id}`);
      await loadStudents();
    } catch {
      alert("Không xóa được (kiểm tra backend / DB).");
    }
  };

  /** Thùng rác: ADMIN/BGH = xóa mềm tài khoản + xem danh sách đã xóa; các vai trò khác = xóa hồ sơ (DELETE). */
  const handleTrashStudent = async (student: Student) => {
    const accountStatus = student.accountStatus || (student.accountActive === false ? "BANNED" : "ACTIVE");
    if (accountStatus === "DELETED") {
      return;
    }
    if (canSoftTrashStudentAccount) {
      if (
        !window.confirm(
          "Chuyển tài khoản vào thùng rác?\nHọc sinh không đăng nhập được nữa; có thể xem lại trong bộ lọc « Tài khoản đã xóa ».",
        )
      ) {
        return;
      }
      try {
        await api.patch(`admin/students/${student.id}/account`, { accountStatus: "DELETED" });
        await loadStudents();
        setStatusFilter("deleted");
      } catch (err) {
        alertApiError(err, "Không chuyển vào thùng rác được — kiểm tra quyền (quản trị / BGH).", "Thùng rác");
      }
      return;
    }
    await handleDeleteStudent(student.id);
  };

  const handleRestoreStudent = async (student: Student) => {
    if (!window.confirm(`Khôi phục tài khoản cho « ${student.name} »? Học sinh có thể đăng nhập lại.`)) return;
    try {
      await api.patch(`admin/students/${student.id}/account`, { accountStatus: "ACTIVE", isActive: true });
      await loadStudents();
    } catch (err) {
      alertApiError(err, "Không khôi phục được — quyền quản trị / BGH.", "Khôi phục");
    }
  };

  const handlePermanentDeleteStudent = async (student: Student) => {
    const acc = student.accountStatus || (student.accountActive === false ? "BANNED" : "ACTIVE");
    if (acc !== "DELETED") return;
    if (
      !window.confirm(
        `Xóa VĨNH VIỄN « ${student.name} »?\nToàn bộ hồ sơ và tài khoản sẽ bị gỡ khỏi hệ thống — không hoàn tác.`,
      )
    ) {
      return;
    }
    try {
      await api.delete(`students/${student.id}`);
      await loadStudents();
    } catch (err) {
      alertApiError(err, "Không xóa vĩnh viễn được.", "Xóa vĩnh viễn");
    }
  };

  const handleViewStudent = (student: Student) => {
    setViewingStudent(student);
  };

  const handleImportExcel = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    try {
      const { data } = await api.post<{ createdCount: number; errors: { row: number; message: string }[] }>(
        "students/import",
        fd,
      );
      const errN = data.errors?.length ?? 0;
      alert(`Đã nhập thành công ${data.createdCount} học sinh.${errN ? ` Có ${errN} dòng lỗi (xem console).` : ""}`);
      if (errN && data.errors?.length) console.warn("Import errors:", data.errors);
      await loadStudents();
    } catch (err) {
      alertApiError(err, "Nhập Excel thất bại — kiểm tra định dạng file và quyền đăng nhập.", "Nhập thất bại");
    }
    e.target.value = "";
  };

  const handleSaveStudent = async (studentData: Partial<Student>) => {
    try {
      if (editingStudent) {
        await api.patch(`students/${editingStudent.id}`, studentData);
      } else {
        await api.post("students", studentData);
      }
      await loadStudents();
      setIsModalOpen(false);
    } catch (err) {
      alertApiError(err, "Lưu thất bại — kiểm tra backend và dữ liệu form.", "Lưu thất bại");
    }
  };

  const handleSaveFullProfile = async (fd: FormData) => {
    try {
      const { data } = await api.post<Student>("students/complete", fd);
      await loadStudents();
      setIsModalOpen(false);
      alert(
        `Đã tạo hồ sơ đầy đủ.\nEmail trường: ${data.email}\nHọc sinh đăng nhập bằng email này (hoặc mã trên QR điểm danh) và mật khẩu là số CCCD — sau đó đổi mật khẩu.`,
      );
    } catch (err) {
      alertApiError(err, "Không tạo được hồ sơ — kiểm tra CCCD, file và quyền (ADMIN/TEACHER).", "Lỗi tạo hồ sơ");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {loading ? <p className="text-sm text-gray-600">Đang tải dữ liệu từ API…</p> : null}

      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">Quản lý học sinh</h2>
          <p className="mt-1 text-gray-600">Tổng số: {students.length} học sinh</p>
        </div>
        <MotionButton type="button" variant="primary" onClick={handleAddStudent}>
          <Plus className="h-5 w-5" />
          Thêm học sinh
        </MotionButton>
      </div>

      <Card hover={false}>
        <div className="flex flex-col gap-6 md:flex-row md:flex-wrap md:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Tìm theo tên, email, lớp…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 outline-none transition-shadow focus:border-primary/40 focus:ring-2 focus:ring-primary/25"
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="appearance-none rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-8 outline-none focus:ring-2 focus:ring-primary/25"
              >
                <option value="all">Tất cả lớp</option>
                {classNames.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
            <div className="relative">
              <ListFilter className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                className="appearance-none rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-8 outline-none focus:ring-2 focus:ring-primary/25"
              >
                <option value="all">Mọi trạng thái</option>
                <option value="studying">Đang học</option>
                <option value="active">Đã từng đăng nhập</option>
                <option value="first">Chưa đăng nhập lần nào</option>
                <option value="locked">Đã khóa</option>
                <option value="onleave">Bảo lưu</option>
                <option value="banned">Bị ban</option>
                <option value="deleted">Tài khoản đã xóa</option>
              </select>
            </div>
            <MotionButton type="button" variant="secondary" className="!py-2.5">
              <Download className="h-4 w-4" />
              Xuất Excel
            </MotionButton>
            <input
              ref={importInputRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={handleImportExcel}
            />
            <MotionButton
              type="button"
              variant="secondary"
              className="!py-2.5"
              onClick={() => importInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              Nhập Excel
            </MotionButton>
          </div>
        </div>
      </Card>

      <Table>
        <TableHeader>
          <tr>
            <TableHead className="w-24">QR</TableHead>
            <TableHead>Học sinh</TableHead>
            <TableHead>Lớp</TableHead>
            <TableHead>Ngày sinh</TableHead>
            <TableHead>Giới tính</TableHead>
            <TableHead>Liên hệ</TableHead>
            <TableHead>Phụ huynh</TableHead>
            <TableHead>Trạng thái TK</TableHead>
            <TableHead className="text-right">Thao tác</TableHead>
          </tr>
        </TableHeader>
        <TableBody>
          {filteredStudents.map((student) => {
            const accountStatusRow =
              student.accountStatus || (student.accountActive === false ? "BANNED" : "ACTIVE");
            const trashDaysLeft = daysUntilPermanentDelete(student.accountDeletedAt);
            return (
            <TableRow key={student.id}>
              <TableCell>
                <StudentQrThumb studentId={student.id} />
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-3">
                  <img src={student.avatar} alt="" className="h-10 w-10 rounded-full object-cover ring-2 ring-gray-100" />
                  <div>
                    <p className="font-medium text-gray-900">{student.name}</p>
                    <p className="text-sm text-gray-500">{student.email}</p>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <span className="inline-block rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
                  {student.className}
                </span>
              </TableCell>
              <TableCell className="text-gray-700">
                {new Date(student.dateOfBirth).toLocaleDateString("vi-VN")}
              </TableCell>
              <TableCell>
                <span
                  className={`inline-block rounded-full px-3 py-1 text-sm ${
                    student.gender === "Nam" ? "bg-sky-100 text-sky-800" : "bg-pink-100 text-pink-800"
                  }`}
                >
                  {student.gender}
                </span>
              </TableCell>
              <TableCell>{student.phone}</TableCell>
              <TableCell>
                <div className="text-sm">
                  <p className="text-gray-900">{student.parentName}</p>
                  <p className="text-gray-500">{student.parentPhone}</p>
                </div>
              </TableCell>
              <TableCell>
                {accountStatusRow === "DELETED" ? (
                  <div className="flex flex-col items-start gap-1">
                    <span className="inline-block rounded-full bg-gray-200 px-2 py-0.5 text-xs font-medium text-gray-700">
                      Đã xóa (thùng rác)
                    </span>
                    {trashDaysLeft != null ? (
                      <span className="max-w-[11rem] text-[10px] leading-snug text-amber-800">
                        {trashDaysLeft === 0
                          ? "Hết hạn 30 ngày — sẽ xóa vĩnh viễn khi hệ thống quét (tối đa 24 giờ)."
                          : `Còn ${trashDaysLeft} ngày sẽ tự xóa vĩnh viễn.`}
                      </span>
                    ) : null}
                  </div>
                ) : accountStatusRow === "BANNED" ? (
                  <span className="inline-block rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-800">
                    Bị ban
                  </span>
                ) : student.studyStatus === "ON_LEAVE" ? (
                  <span className="inline-block rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-800">
                    Bảo lưu
                  </span>
                ) : student.accountActive === false ? (
                  <span className="inline-block rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">
                    Khóa
                  </span>
                ) : student.hasLoggedIn ? (
                  <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                    Hoạt động
                  </span>
                ) : (
                  <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                    Chưa đăng nhập
                  </span>
                )}
              </TableCell>
              <TableCell className="text-right">
                <div className="flex flex-wrap items-center justify-end gap-1">
                  <Link
                    to={`/students/${student.id}/card`}
                    className="rounded-lg p-2 text-gray-600 hover:bg-indigo-50 hover:text-indigo-700"
                    title="In thẻ HS"
                  >
                    <Printer className="h-4 w-4" />
                  </Link>
                  {isAdmin && accountStatusRow !== "DELETED" ? (
                    <>
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.08 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => {
                          setResetTarget(student);
                          setNewPassword("");
                        }}
                        className="rounded-lg p-2 text-gray-600 hover:bg-violet-50 hover:text-violet-700"
                        title="Đặt lại mật khẩu"
                      >
                        <KeyRound className="h-4 w-4" />
                      </motion.button>
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.08 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() =>
                          void api.patch(`admin/students/${student.id}/account`, {
                            accountStatus: student.accountStatus === "BANNED" ? "ACTIVE" : "BANNED",
                          }).then(loadStudents)
                        }
                        className="rounded-lg px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100"
                        title={student.accountStatus === "BANNED" ? "Bỏ ban" : "Ban tài khoản"}
                      >
                        {student.accountStatus === "BANNED" ? "Bỏ ban" : "Ban"}
                      </motion.button>
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.08 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() =>
                          void api.patch(`admin/students/${student.id}/account`, {
                            studyStatus: student.studyStatus === "ON_LEAVE" ? "STUDYING" : "ON_LEAVE",
                          }).then(loadStudents)
                        }
                        className="rounded-lg px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100"
                        title={student.studyStatus === "ON_LEAVE" ? "Bỏ bảo lưu" : "Chuyển bảo lưu"}
                      >
                        {student.studyStatus === "ON_LEAVE" ? "Học lại" : "Bảo lưu"}
                      </motion.button>
                    </>
                  ) : null}
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleViewStudent(student)}
                    className="rounded-lg p-2 text-gray-600 hover:bg-primary/10 hover:text-primary"
                    title="Xem chi tiết"
                  >
                    <Eye className="h-4 w-4" />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleEditStudent(student)}
                    disabled={accountStatusRow === "DELETED"}
                    className="rounded-lg p-2 text-gray-600 hover:bg-emerald-50 hover:text-emerald-700 disabled:pointer-events-none disabled:opacity-35"
                    title={accountStatusRow === "DELETED" ? "Không sửa khi đang trong thùng rác" : "Chỉnh sửa"}
                  >
                    <Edit className="h-4 w-4" />
                  </motion.button>
                  {accountStatusRow !== "DELETED" ? (
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.08 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => void handleTrashStudent(student)}
                      className="rounded-lg p-2 text-gray-600 hover:bg-red-50 hover:text-red-600"
                      title={
                        canSoftTrashStudentAccount
                          ? "Chuyển vào thùng rác (xóa tài khoản)"
                          : "Xóa hồ sơ học sinh"
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </motion.button>
                  ) : canSoftTrashStudentAccount ? (
                    <>
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.08 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => void handleRestoreStudent(student)}
                        className="rounded-lg p-2 text-gray-600 hover:bg-emerald-50 hover:text-emerald-700"
                        title="Khôi phục tài khoản"
                      >
                        <Undo2 className="h-4 w-4" />
                      </motion.button>
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.08 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => void handlePermanentDeleteStudent(student)}
                        className="rounded-lg p-2 text-gray-600 hover:bg-red-50 hover:text-red-700"
                        title="Xóa vĩnh viễn khỏi hệ thống"
                      >
                        <Trash2 className="h-4 w-4" />
                      </motion.button>
                    </>
                  ) : null}
                </div>
              </TableCell>
            </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {filteredStudents.length === 0 ? (
        <p className="py-8 text-center text-sm text-gray-500">Không tìm thấy học sinh nào</p>
      ) : null}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingStudent ? "Chỉnh sửa học sinh" : "Thêm học sinh mới"}
        size="full"
      >
        <StudentForm
          key={editingStudent ? `e-${editingStudent.id}` : "new"}
          student={editingStudent}
          onSave={handleSaveStudent}
          onSaveFull={handleSaveFullProfile}
          onCancel={() => setIsModalOpen(false)}
        />
      </Modal>

      <Modal
        isOpen={viewingStudent !== null}
        onClose={() => setViewingStudent(null)}
        title="Thông tin chi tiết học sinh"
      >
        {viewingStudent && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-4 border-b border-gray-200 pb-6 sm:flex-row sm:items-center">
              <img
                src={viewingStudent.avatar}
                alt=""
                className="h-20 w-20 shrink-0 rounded-full object-cover ring-2 ring-gray-100"
              />
              <div className="min-w-0 flex-1">
                <h3 className="text-xl font-semibold text-gray-900">{viewingStudent.name}</h3>
                <p className="text-sm text-gray-600">Lớp {viewingStudent.className}</p>
                {viewingStudent.intakeYear != null ? (() => {
                  const range = getSchoolYearRange(viewingStudent.intakeYear, viewingStudent.className);
                  return range ? <p className="text-sm text-gray-600">Khóa {range.start} - {range.end}</p> : null;
                })() : null}
              </div>
              <div className="flex shrink-0 flex-col items-center gap-1 rounded-xl border border-gray-100 bg-gray-50 p-3">
                <StudentQrThumb studentId={viewingStudent.id} className="h-28 w-28 rounded-lg border border-white bg-white object-contain p-1 shadow-sm" />
                <span className="text-xs text-gray-500">QR điểm danh</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="text-sm text-gray-600">Ngày sinh</label>
                <p className="font-medium text-gray-900">
                  {new Date(viewingStudent.dateOfBirth).toLocaleDateString("vi-VN")}
                </p>
              </div>
              <div>
                <label className="text-sm text-gray-600">Giới tính</label>
                <p className="font-medium text-gray-900">{viewingStudent.gender}</p>
              </div>
              <div className="col-span-2">
                <label className="text-sm text-gray-600">Địa chỉ</label>
                <p className="font-medium text-gray-900">{viewingStudent.address}</p>
              </div>
              <div>
                <label className="text-sm text-gray-600">Số điện thoại</label>
                <p className="font-medium text-gray-900">{viewingStudent.phone}</p>
              </div>
              <div>
                <label className="text-sm text-gray-600">Email</label>
                <p className="font-medium text-gray-900">{viewingStudent.email}</p>
              </div>
              <div>
                <label className="text-sm text-gray-600">Phụ huynh</label>
                <p className="font-medium text-gray-900">{viewingStudent.parentName}</p>
              </div>
              <div>
                <label className="text-sm text-gray-600">SĐT phụ huynh</label>
                <p className="font-medium text-gray-900">{viewingStudent.parentPhone}</p>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-gray-200 pt-4">
              <Link
                to={`/students/${viewingStudent.id}/card`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                <Printer className="mr-2 h-4 w-4" />
                In thẻ
              </Link>
              <MotionButton type="button" variant="secondary" onClick={() => setViewingStudent(null)}>
                Đóng
              </MotionButton>
              <MotionButton
                type="button"
                variant="primary"
                onClick={() => {
                  handleEditStudent(viewingStudent);
                  setViewingStudent(null);
                }}
              >
                Chỉnh sửa
              </MotionButton>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={resetTarget !== null}
        onClose={() => {
          setResetTarget(null);
          setNewPassword("");
        }}
        title="Đặt lại mật khẩu học sinh"
      >
        {resetTarget ? (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Học sinh: <strong>{resetTarget.name}</strong> — <span className="text-gray-500">{resetTarget.email}</span>
            </p>
            <label className="block text-sm font-medium text-gray-700">
              Mật khẩu mới (tối thiểu 8 ký tự)
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
                autoComplete="new-password"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <MotionButton
                type="button"
                variant="secondary"
                onClick={() => {
                  setResetTarget(null);
                  setNewPassword("");
                }}
              >
                Hủy
              </MotionButton>
              <MotionButton type="button" variant="primary" onClick={() => void submitResetPassword()}>
                Lưu
              </MotionButton>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};

export default Students;
