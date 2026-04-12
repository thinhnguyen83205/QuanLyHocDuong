import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { Plus, Search, Edit, Trash2, Eye, Filter, Download, Upload } from "lucide-react";
import Modal from "../components/Modal";
import StudentForm from "../components/StudentForm";
import { Card } from "../components/Card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/Table";
import { MotionButton } from "../components/MotionButton";
import { api } from "../../lib/api";
import { alertApiError } from "../../lib/httpError";

interface Student {
  id: number;
  name: string;
  dateOfBirth: string;
  gender: string;
  address: string;
  phone: string;
  email: string;
  className: string;
  parentName: string;
  parentPhone: string;
  avatar: string;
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

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedClass, setSelectedClass] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);

  const classes = ["Tất cả", "10A1", "10B1", "11B2", "12A3"];

  const filteredStudents = students.filter((student) => {
    const matchesSearch =
      student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesClass = selectedClass === "all" || student.className === selectedClass;
    return matchesSearch && matchesClass;
  });

  const handleAddStudent = () => {
    setEditingStudent(null);
    setIsModalOpen(true);
  };

  const handleEditStudent = (student: Student) => {
    setEditingStudent(student);
    setIsModalOpen(true);
  };

  const handleDeleteStudent = async (id: number) => {
    if (!confirm("Bạn có chắc chắn muốn xóa học sinh này?")) return;
    try {
      await api.delete(`students/${id}`);
      await loadStudents();
    } catch {
      alert("Không xóa được (kiểm tra backend / DB).");
    }
  };

  const handleViewStudent = (student: Student) => {
    setViewingStudent(student);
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
              placeholder="Tìm kiếm theo tên, email..."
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
                {classes.slice(1).map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
            <MotionButton type="button" variant="secondary" className="!py-2.5">
              <Download className="h-4 w-4" />
              Xuất Excel
            </MotionButton>
            <MotionButton type="button" variant="secondary" className="!py-2.5">
              <Upload className="h-4 w-4" />
              Nhập Excel
            </MotionButton>
          </div>
        </div>
      </Card>

      <Table>
        <TableHeader>
          <tr>
            <TableHead>Học sinh</TableHead>
            <TableHead>Lớp</TableHead>
            <TableHead>Ngày sinh</TableHead>
            <TableHead>Giới tính</TableHead>
            <TableHead>Liên hệ</TableHead>
            <TableHead>Phụ huynh</TableHead>
            <TableHead className="text-right">Thao tác</TableHead>
          </tr>
        </TableHeader>
        <TableBody>
          {filteredStudents.map((student) => (
            <TableRow key={student.id}>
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
              <TableCell className="text-right">
                <div className="flex items-center justify-end gap-1">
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
                    className="rounded-lg p-2 text-gray-600 hover:bg-emerald-50 hover:text-emerald-700"
                    title="Chỉnh sửa"
                  >
                    <Edit className="h-4 w-4" />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleDeleteStudent(student.id)}
                    className="rounded-lg p-2 text-gray-600 hover:bg-red-50 hover:text-red-600"
                    title="Xóa"
                  >
                    <Trash2 className="h-4 w-4" />
                  </motion.button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {filteredStudents.length === 0 ? (
        <p className="py-8 text-center text-sm text-gray-500">Không tìm thấy học sinh nào</p>
      ) : null}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingStudent ? "Chỉnh sửa học sinh" : "Thêm học sinh mới"}
      >
        <StudentForm
          key={editingStudent ? `e-${editingStudent.id}` : "new"}
          student={editingStudent}
          onSave={handleSaveStudent}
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
            <div className="flex items-center gap-4 border-b border-gray-200 pb-6">
              <img
                src={viewingStudent.avatar}
                alt=""
                className="h-20 w-20 rounded-full object-cover ring-2 ring-gray-100"
              />
              <div>
                <h3 className="text-xl font-semibold text-gray-900">{viewingStudent.name}</h3>
                <p className="text-gray-600">Lớp {viewingStudent.className}</p>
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

            <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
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
    </div>
  );
};

export default Students;
