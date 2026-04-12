import { useState } from "react";
import { Plus, Search, Edit, Trash2, Users, GraduationCap } from "lucide-react";
import Modal from "../components/Modal";
import ClassForm from "../components/ClassForm";

interface Class {
  id: number;
  name: string;
  grade: string;
  teacher: string;
  studentCount: number;
  capacity: number;
  room: string;
}

const Classes = () => {
  const [classes, setClasses] = useState<Class[]>([
    { id: 1, name: "10A1", grade: "10", teacher: "Nguyễn Văn An", studentCount: 35, capacity: 40, room: "Phòng 101" },
    { id: 2, name: "10A2", grade: "10", teacher: "Trần Thị Bình", studentCount: 38, capacity: 40, room: "Phòng 102" },
    { id: 3, name: "10B1", grade: "10", teacher: "Lê Văn Cường", studentCount: 32, capacity: 40, room: "Phòng 103" },
    { id: 4, name: "11A1", grade: "11", teacher: "Phạm Thị Dung", studentCount: 36, capacity: 40, room: "Phòng 201" },
    { id: 5, name: "11B2", grade: "11", teacher: "Hoàng Văn Em", studentCount: 33, capacity: 40, room: "Phòng 202" },
    { id: 6, name: "12A3", grade: "12", teacher: "Võ Thị Giang", studentCount: 40, capacity: 40, room: "Phòng 301" },
  ]);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedGrade, setSelectedGrade] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<Class | null>(null);

  const grades = ["Tất cả", "10", "11", "12"];

  const filteredClasses = classes.filter(cls => {
    const matchesSearch = cls.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         cls.teacher.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesGrade = selectedGrade === "all" || cls.grade === selectedGrade;
    return matchesSearch && matchesGrade;
  });

  const handleAddClass = () => {
    setEditingClass(null);
    setIsModalOpen(true);
  };

  const handleEditClass = (cls: Class) => {
    setEditingClass(cls);
    setIsModalOpen(true);
  };

  const handleDeleteClass = (id: number) => {
    if (confirm("Bạn có chắc chắn muốn xóa lớp học này?")) {
      setClasses(classes.filter(c => c.id !== id));
    }
  };

  const handleSaveClass = (classData: Partial<Class>) => {
    if (editingClass) {
      setClasses(classes.map(c =>
        c.id === editingClass.id ? { ...c, ...classData } : c
      ));
    } else {
      const newClass: Class = {
        id: Math.max(...classes.map(c => c.id)) + 1,
        studentCount: 0,
        ...classData as Class
      };
      setClasses([...classes, newClass]);
    }
    setIsModalOpen(false);
  };

  const getUtilizationColor = (studentCount: number, capacity: number) => {
    const percentage = (studentCount / capacity) * 100;
    if (percentage >= 90) return "text-red-600 bg-red-50";
    if (percentage >= 70) return "text-yellow-600 bg-yellow-50";
    return "text-green-600 bg-green-50";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Quản lý lớp học</h2>
          <p className="text-gray-600 mt-1">Tổng số: {classes.length} lớp</p>
        </div>
        <button
          onClick={handleAddClass}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
        >
          <Plus className="w-5 h-5" />
          Thêm lớp học
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Tìm kiếm theo tên lớp, giáo viên..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
          </div>
          <select
            value={selectedGrade}
            onChange={(e) => setSelectedGrade(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          >
            <option value="all">Tất cả khối</option>
            {grades.slice(1).map(grade => (
              <option key={grade} value={grade}>Khối {grade}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Classes Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredClasses.map((cls) => (
          <div key={cls.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-xl font-semibold text-gray-900">{cls.name}</h3>
                <p className="text-sm text-gray-500">Khối {cls.grade}</p>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${getUtilizationColor(cls.studentCount, cls.capacity)}`}>
                {Math.round((cls.studentCount / cls.capacity) * 100)}%
              </span>
            </div>

            <div className="space-y-3 mb-4">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <GraduationCap className="w-4 h-4 text-gray-400" />
                <span>GVCN: {cls.teacher}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Users className="w-4 h-4 text-gray-400" />
                <span>{cls.studentCount}/{cls.capacity} học sinh</span>
              </div>
              <div className="text-sm text-gray-600">
                <span className="font-medium">Phòng học:</span> {cls.room}
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mb-4">
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className={`h-2 rounded-full transition-all ${
                    (cls.studentCount / cls.capacity) >= 0.9 ? 'bg-red-500' :
                    (cls.studentCount / cls.capacity) >= 0.7 ? 'bg-yellow-500' : 'bg-green-500'
                  }`}
                  style={{ width: `${(cls.studentCount / cls.capacity) * 100}%` }}
                ></div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => handleEditClass(cls)}
                className="flex-1 px-3 py-2 text-sm bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors flex items-center justify-center gap-1"
              >
                <Edit className="w-4 h-4" />
                Chỉnh sửa
              </button>
              <button
                onClick={() => handleDeleteClass(cls.id)}
                className="px-3 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {filteredClasses.length === 0 && (
        <div className="bg-white rounded-xl p-12 text-center shadow-sm border border-gray-100">
          <p className="text-gray-500">Không tìm thấy lớp học nào</p>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingClass ? "Chỉnh sửa lớp học" : "Thêm lớp học mới"}
        size="md"
      >
        <ClassForm
          classData={editingClass}
          onSave={handleSaveClass}
          onCancel={() => setIsModalOpen(false)}
        />
      </Modal>
    </div>
  );
};

export default Classes;
