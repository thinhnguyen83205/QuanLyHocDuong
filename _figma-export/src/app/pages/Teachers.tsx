import { useState } from "react";
import { Plus, Search, Edit, Trash2, Eye, Mail, Phone } from "lucide-react";
import Modal from "../components/Modal";
import TeacherForm from "../components/TeacherForm";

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
  avatar: string;
}

const Teachers = () => {
  const [teachers, setTeachers] = useState<Teacher[]>([
    {
      id: 1,
      name: "Nguyễn Văn An",
      email: "nguyenvanan@school.edu.vn",
      phone: "0901234567",
      subject: "Toán",
      dateOfBirth: "1985-05-15",
      gender: "Nam",
      address: "123 Lê Lợi, Q1, TP.HCM",
      qualifications: "Thạc sĩ Toán học",
      assignedClasses: ["10A1", "10A2", "11B1"],
      avatar: "https://ui-avatars.com/api/?name=Nguyen+Van+An&background=3b82f6&color=fff"
    },
    {
      id: 2,
      name: "Trần Thị Bình",
      email: "tranthibinh@school.edu.vn",
      phone: "0907654321",
      subject: "Văn",
      dateOfBirth: "1988-08-20",
      gender: "Nữ",
      address: "456 Nguyễn Huệ, Q1, TP.HCM",
      qualifications: "Cử nhân Ngữ văn",
      assignedClasses: ["10B1", "11A1"],
      avatar: "https://ui-avatars.com/api/?name=Tran+Thi+Binh&background=ec4899&color=fff"
    },
    {
      id: 3,
      name: "Lê Văn Cường",
      email: "levancuong@school.edu.vn",
      phone: "0909876543",
      subject: "Tiếng Anh",
      dateOfBirth: "1990-03-10",
      gender: "Nam",
      address: "789 Hai Bà Trưng, Q3, TP.HCM",
      qualifications: "Thạc sĩ Ngôn ngữ Anh",
      assignedClasses: ["10A1", "11B2", "12A3"],
      avatar: "https://ui-avatars.com/api/?name=Le+Van+Cuong&background=10b981&color=fff"
    },
    {
      id: 4,
      name: "Phạm Thị Dung",
      email: "phamthidung@school.edu.vn",
      phone: "0908765432",
      subject: "Vật lý",
      dateOfBirth: "1987-12-25",
      gender: "Nữ",
      address: "321 Trần Hưng Đạo, Q5, TP.HCM",
      qualifications: "Tiến sĩ Vật lý",
      assignedClasses: ["11A1", "12A3"],
      avatar: "https://ui-avatars.com/api/?name=Pham+Thi+Dung&background=8b5cf6&color=fff"
    },
  ]);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [viewingTeacher, setViewingTeacher] = useState<Teacher | null>(null);

  const subjects = ["Tất cả", "Toán", "Văn", "Tiếng Anh", "Vật lý", "Hóa học", "Sinh học", "Lịch sử", "Địa lý"];

  const filteredTeachers = teachers.filter(teacher => {
    const matchesSearch = teacher.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         teacher.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSubject = selectedSubject === "all" || teacher.subject === selectedSubject;
    return matchesSearch && matchesSubject;
  });

  const handleAddTeacher = () => {
    setEditingTeacher(null);
    setIsModalOpen(true);
  };

  const handleEditTeacher = (teacher: Teacher) => {
    setEditingTeacher(teacher);
    setIsModalOpen(true);
  };

  const handleDeleteTeacher = (id: number) => {
    if (confirm("Bạn có chắc chắn muốn xóa giáo viên này?")) {
      setTeachers(teachers.filter(t => t.id !== id));
    }
  };

  const handleViewTeacher = (teacher: Teacher) => {
    setViewingTeacher(teacher);
  };

  const handleSaveTeacher = (teacherData: Partial<Teacher>) => {
    if (editingTeacher) {
      setTeachers(teachers.map(t =>
        t.id === editingTeacher.id ? { ...t, ...teacherData } : t
      ));
    } else {
      const newTeacher: Teacher = {
        id: Math.max(...teachers.map(t => t.id)) + 1,
        avatar: `https://ui-avatars.com/api/?name=${teacherData.name?.replace(/\s/g, '+')}&background=random&color=fff`,
        assignedClasses: teacherData.assignedClasses || [],
        ...teacherData as Teacher
      };
      setTeachers([...teachers, newTeacher]);
    }
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Quản lý giáo viên</h2>
          <p className="text-gray-600 mt-1">Tổng số: {teachers.length} giáo viên</p>
        </div>
        <button
          onClick={handleAddTeacher}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
        >
          <Plus className="w-5 h-5" />
          Thêm giáo viên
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
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          >
            <option value="all">Tất cả môn</option>
            {subjects.slice(1).map(subject => (
              <option key={subject} value={subject}>{subject}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Teachers Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredTeachers.map((teacher) => (
          <div key={teacher.id} className="bg-white rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-all overflow-hidden">
            <div className="bg-gradient-to-r from-blue-500 to-blue-600 h-24"></div>
            <div className="px-6 pb-6">
              <div className="flex justify-center -mt-12 mb-4">
                <img
                  src={teacher.avatar}
                  alt={teacher.name}
                  className="w-24 h-24 rounded-full border-4 border-white shadow-lg"
                />
              </div>

              <div className="text-center mb-4">
                <h3 className="text-xl font-semibold text-gray-900 mb-1">{teacher.name}</h3>
                <span className="inline-block px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-medium">
                  {teacher.subject}
                </span>
              </div>

              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Mail className="w-4 h-4 text-gray-400" />
                  <span className="truncate">{teacher.email}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Phone className="w-4 h-4 text-gray-400" />
                  <span>{teacher.phone}</span>
                </div>
              </div>

              <div className="mb-4">
                <p className="text-xs text-gray-500 mb-2">Lớp phụ trách:</p>
                <div className="flex flex-wrap gap-1">
                  {teacher.assignedClasses.map((cls, idx) => (
                    <span key={idx} className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs">
                      {cls}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => handleViewTeacher(teacher)}
                  className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors flex items-center justify-center gap-1"
                >
                  <Eye className="w-4 h-4" />
                  Xem
                </button>
                <button
                  onClick={() => handleEditTeacher(teacher)}
                  className="flex-1 px-3 py-2 text-sm bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors flex items-center justify-center gap-1"
                >
                  <Edit className="w-4 h-4" />
                  Sửa
                </button>
                <button
                  onClick={() => handleDeleteTeacher(teacher.id)}
                  className="px-3 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {filteredTeachers.length === 0 && (
        <div className="bg-white rounded-xl p-12 text-center shadow-sm border border-gray-100">
          <p className="text-gray-500">Không tìm thấy giáo viên nào</p>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingTeacher ? "Chỉnh sửa giáo viên" : "Thêm giáo viên mới"}
      >
        <TeacherForm
          teacher={editingTeacher}
          onSave={handleSaveTeacher}
          onCancel={() => setIsModalOpen(false)}
        />
      </Modal>

      {/* View Detail Modal */}
      <Modal
        isOpen={viewingTeacher !== null}
        onClose={() => setViewingTeacher(null)}
        title="Thông tin chi tiết giáo viên"
      >
        {viewingTeacher && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 pb-6 border-b border-gray-200">
              <img
                src={viewingTeacher.avatar}
                alt={viewingTeacher.name}
                className="w-20 h-20 rounded-full"
              />
              <div>
                <h3 className="text-xl font-semibold text-gray-900">{viewingTeacher.name}</h3>
                <p className="text-gray-600">Giáo viên môn {viewingTeacher.subject}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm text-gray-600">Ngày sinh</label>
                <p className="font-medium text-gray-900">
                  {new Date(viewingTeacher.dateOfBirth).toLocaleDateString("vi-VN")}
                </p>
              </div>
              <div>
                <label className="text-sm text-gray-600">Giới tính</label>
                <p className="font-medium text-gray-900">{viewingTeacher.gender}</p>
              </div>
              <div>
                <label className="text-sm text-gray-600">Email</label>
                <p className="font-medium text-gray-900">{viewingTeacher.email}</p>
              </div>
              <div>
                <label className="text-sm text-gray-600">Số điện thoại</label>
                <p className="font-medium text-gray-900">{viewingTeacher.phone}</p>
              </div>
              <div className="col-span-2">
                <label className="text-sm text-gray-600">Trình độ</label>
                <p className="font-medium text-gray-900">{viewingTeacher.qualifications}</p>
              </div>
              <div className="col-span-2">
                <label className="text-sm text-gray-600">Địa chỉ</label>
                <p className="font-medium text-gray-900">{viewingTeacher.address}</p>
              </div>
              <div className="col-span-2">
                <label className="text-sm text-gray-600">Lớp phụ trách</label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {viewingTeacher.assignedClasses.map((cls, idx) => (
                    <span key={idx} className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm">
                      {cls}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-gray-200">
              <button
                onClick={() => setViewingTeacher(null)}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Đóng
              </button>
              <button
                onClick={() => {
                  handleEditTeacher(viewingTeacher);
                  setViewingTeacher(null);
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

export default Teachers;
