import { useState } from "react";
import { Plus, Search, Edit, Trash2, Eye, Filter, Download, Upload } from "lucide-react";
import Modal from "../components/Modal";
import StudentForm from "../components/StudentForm";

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
  const [students, setStudents] = useState<Student[]>([
    {
      id: 1,
      name: "Nguyễn Văn An",
      dateOfBirth: "2010-05-15",
      gender: "Nam",
      address: "123 Lê Lợi, Q1, TP.HCM",
      phone: "0901234567",
      email: "nguyenvanan@student.edu.vn",
      className: "10A1",
      parentName: "Nguyễn Văn Cha",
      parentPhone: "0912345678",
      avatar: "https://ui-avatars.com/api/?name=Nguyen+Van+An&background=3b82f6&color=fff"
    },
    {
      id: 2,
      name: "Trần Thị Bình",
      dateOfBirth: "2010-08-20",
      gender: "Nữ",
      address: "456 Nguyễn Huệ, Q1, TP.HCM",
      phone: "0907654321",
      email: "tranthibinh@student.edu.vn",
      className: "10A1",
      parentName: "Trần Văn Cha",
      parentPhone: "0923456789",
      avatar: "https://ui-avatars.com/api/?name=Tran+Thi+Binh&background=ec4899&color=fff"
    },
    {
      id: 3,
      name: "Lê Văn Cường",
      dateOfBirth: "2009-03-10",
      gender: "Nam",
      address: "789 Hai Bà Trưng, Q3, TP.HCM",
      phone: "0909876543",
      email: "levancuong@student.edu.vn",
      className: "11B2",
      parentName: "Lê Văn Cha",
      parentPhone: "0934567890",
      avatar: "https://ui-avatars.com/api/?name=Le+Van+Cuong&background=10b981&color=fff"
    },
    {
      id: 4,
      name: "Phạm Thị Dung",
      dateOfBirth: "2008-12-25",
      gender: "Nữ",
      address: "321 Trần Hưng Đạo, Q5, TP.HCM",
      phone: "0908765432",
      email: "phamthidung@student.edu.vn",
      className: "12A3",
      parentName: "Phạm Văn Cha",
      parentPhone: "0945678901",
      avatar: "https://ui-avatars.com/api/?name=Pham+Thi+Dung&background=8b5cf6&color=fff"
    },
    {
      id: 5,
      name: "Hoàng Văn Em",
      dateOfBirth: "2010-07-18",
      gender: "Nam",
      address: "654 Võ Thị Sáu, Q3, TP.HCM",
      phone: "0906543210",
      email: "hoangvanem@student.edu.vn",
      className: "10B1",
      parentName: "Hoàng Văn Cha",
      parentPhone: "0956789012",
      avatar: "https://ui-avatars.com/api/?name=Hoang+Van+Em&background=f59e0b&color=fff"
    },
  ]);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedClass, setSelectedClass] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);

  const classes = ["Tất cả", "10A1", "10B1", "11B2", "12A3"];

  const filteredStudents = students.filter(student => {
    const matchesSearch = student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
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

  const handleDeleteStudent = (id: number) => {
    if (confirm("Bạn có chắc chắn muốn xóa học sinh này?")) {
      setStudents(students.filter(s => s.id !== id));
    }
  };

  const handleViewStudent = (student: Student) => {
    setViewingStudent(student);
  };

  const handleSaveStudent = (studentData: Partial<Student>) => {
    if (editingStudent) {
      setStudents(students.map(s =>
        s.id === editingStudent.id ? { ...s, ...studentData } : s
      ));
    } else {
      const newStudent: Student = {
        id: Math.max(...students.map(s => s.id)) + 1,
        avatar: `https://ui-avatars.com/api/?name=${studentData.name?.replace(/\s/g, '+')}&background=random&color=fff`,
        ...studentData as Student
      };
      setStudents([...students, newStudent]);
    }
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Quản lý học sinh</h2>
          <p className="text-gray-600 mt-1">Tổng số: {students.length} học sinh</p>
        </div>
        <button
          onClick={handleAddStudent}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
        >
          <Plus className="w-5 h-5" />
          Thêm học sinh
        </button>
      </div>

      {/* Filters and Search */}
      <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Tìm kiếm theo tên, email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
          </div>
          <div className="flex gap-2">
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="pl-10 pr-8 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none appearance-none bg-white"
              >
                <option value="all">Tất cả lớp</option>
                {classes.slice(1).map(cls => (
                  <option key={cls} value={cls}>{cls}</option>
                ))}
              </select>
            </div>
            <button className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-2">
              <Download className="w-4 h-4" />
              Xuất Excel
            </button>
            <button className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-2">
              <Upload className="w-4 h-4" />
              Nhập Excel
            </button>
          </div>
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Học sinh</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Lớp</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Ngày sinh</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Giới tính</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Liên hệ</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Phụ huynh</th>
                <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredStudents.map((student) => (
                <tr key={student.id} className="hover:bg-gray-50 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={student.avatar}
                        alt={student.name}
                        className="w-10 h-10 rounded-full"
                      />
                      <div>
                        <p className="font-medium text-gray-900">{student.name}</p>
                        <p className="text-sm text-gray-500">{student.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span className="inline-block px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-medium">
                      {student.className}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-600">
                    {new Date(student.dateOfBirth).toLocaleDateString("vi-VN")}
                  </td>
                  <td className="py-3 px-4">
                    <span className={`inline-block px-2 py-1 rounded-full text-sm ${
                      student.gender === "Nam"
                        ? "bg-blue-100 text-blue-700"
                        : "bg-pink-100 text-pink-700"
                    }`}>
                      {student.gender}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-600">{student.phone}</td>
                  <td className="py-3 px-4">
                    <div className="text-sm">
                      <p className="text-gray-900">{student.parentName}</p>
                      <p className="text-gray-500">{student.parentPhone}</p>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => handleViewStudent(student)}
                        className="p-1.5 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Xem chi tiết"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleEditStudent(student)}
                        className="p-1.5 text-gray-600 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                        title="Chỉnh sửa"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteStudent(student.id)}
                        className="p-1.5 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Xóa"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredStudents.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">Không tìm thấy học sinh nào</p>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingStudent ? "Chỉnh sửa học sinh" : "Thêm học sinh mới"}
      >
        <StudentForm
          student={editingStudent}
          onSave={handleSaveStudent}
          onCancel={() => setIsModalOpen(false)}
        />
      </Modal>

      {/* View Detail Modal */}
      <Modal
        isOpen={viewingStudent !== null}
        onClose={() => setViewingStudent(null)}
        title="Thông tin chi tiết học sinh"
      >
        {viewingStudent && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 pb-6 border-b border-gray-200">
              <img
                src={viewingStudent.avatar}
                alt={viewingStudent.name}
                className="w-20 h-20 rounded-full"
              />
              <div>
                <h3 className="text-xl font-semibold text-gray-900">{viewingStudent.name}</h3>
                <p className="text-gray-600">Lớp {viewingStudent.className}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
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

            <div className="flex justify-end gap-2 pt-4 border-t border-gray-200">
              <button
                onClick={() => setViewingStudent(null)}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Đóng
              </button>
              <button
                onClick={() => {
                  handleEditStudent(viewingStudent);
                  setViewingStudent(null);
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Chỉnh sửa
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Students;
