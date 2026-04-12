import { useState } from "react";
import { Plus, Search, Edit, Trash2, BookOpen } from "lucide-react";
import Modal from "../components/Modal";

interface Subject {
  id: number;
  name: string;
  code: string;
  description: string;
  credits: number;
  teacherCount: number;
  color: string;
}

const Subjects = () => {
  const [subjects, setSubjects] = useState<Subject[]>([
    { id: 1, name: "Toán", code: "MATH", description: "Môn Toán học", credits: 4, teacherCount: 5, color: "blue" },
    { id: 2, name: "Văn", code: "LIT", description: "Ngữ văn", credits: 3, teacherCount: 4, color: "pink" },
    { id: 3, name: "Tiếng Anh", code: "ENG", description: "Ngoại ngữ Tiếng Anh", credits: 3, teacherCount: 6, color: "green" },
    { id: 4, name: "Vật lý", code: "PHY", description: "Vật lý", credits: 3, teacherCount: 3, color: "purple" },
    { id: 5, name: "Hóa học", code: "CHEM", description: "Hóa học", credits: 3, teacherCount: 3, color: "orange" },
    { id: 6, name: "Sinh học", code: "BIO", description: "Sinh học", credits: 2, teacherCount: 2, color: "teal" },
    { id: 7, name: "Lịch sử", code: "HIST", description: "Lịch sử", credits: 2, teacherCount: 2, color: "yellow" },
    { id: 8, name: "Địa lý", code: "GEO", description: "Địa lý", credits: 2, teacherCount: 2, color: "indigo" },
  ]);

  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);

  const filteredSubjects = subjects.filter(subject =>
    subject.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    subject.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddSubject = () => {
    setEditingSubject(null);
    setIsModalOpen(true);
  };

  const handleEditSubject = (subject: Subject) => {
    setEditingSubject(subject);
    setIsModalOpen(true);
  };

  const handleDeleteSubject = (id: number) => {
    if (confirm("Bạn có chắc chắn muốn xóa môn học này?")) {
      setSubjects(subjects.filter(s => s.id !== id));
    }
  };

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);

    const subjectData = {
      name: formData.get("name") as string,
      code: formData.get("code") as string,
      description: formData.get("description") as string,
      credits: parseInt(formData.get("credits") as string),
      color: formData.get("color") as string,
    };

    if (editingSubject) {
      setSubjects(subjects.map(s =>
        s.id === editingSubject.id ? { ...s, ...subjectData } : s
      ));
    } else {
      const newSubject: Subject = {
        id: Math.max(...subjects.map(s => s.id)) + 1,
        teacherCount: 0,
        ...subjectData
      };
      setSubjects([...subjects, newSubject]);
    }
    setIsModalOpen(false);
  };

  const colorOptions = [
    { value: "blue", label: "Xanh dương", class: "bg-blue-500" },
    { value: "green", label: "Xanh lá", class: "bg-green-500" },
    { value: "purple", label: "Tím", class: "bg-purple-500" },
    { value: "pink", label: "Hồng", class: "bg-pink-500" },
    { value: "orange", label: "Cam", class: "bg-orange-500" },
    { value: "teal", label: "Xanh ngọc", class: "bg-teal-500" },
    { value: "yellow", label: "Vàng", class: "bg-yellow-500" },
    { value: "indigo", label: "Chàm", class: "bg-indigo-500" },
  ];

  const getColorClass = (color: string) => {
    const colorMap: Record<string, string> = {
      blue: "bg-blue-500",
      green: "bg-green-500",
      purple: "bg-purple-500",
      pink: "bg-pink-500",
      orange: "bg-orange-500",
      teal: "bg-teal-500",
      yellow: "bg-yellow-500",
      indigo: "bg-indigo-500"
    };
    return colorMap[color] || "bg-gray-500";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Quản lý môn học</h2>
          <p className="text-gray-600 mt-1">Tổng số: {subjects.length} môn học</p>
        </div>
        <button
          onClick={handleAddSubject}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
        >
          <Plus className="w-5 h-5" />
          Thêm môn học
        </button>
      </div>

      {/* Search */}
      <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Tìm kiếm theo tên, mã môn..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          />
        </div>
      </div>

      {/* Subjects Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
        {filteredSubjects.map((subject) => (
          <div key={subject.id} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-all">
            <div className={`${getColorClass(subject.color)} h-2`}></div>
            <div className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div className={`${getColorClass(subject.color)} p-3 rounded-lg`}>
                  <BookOpen className="w-6 h-6 text-white" />
                </div>
                <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs font-medium">
                  {subject.code}
                </span>
              </div>

              <h3 className="text-lg font-semibold text-gray-900 mb-2">{subject.name}</h3>
              <p className="text-sm text-gray-600 mb-4 line-clamp-2">{subject.description}</p>

              <div className="flex items-center justify-between mb-4 text-sm">
                <span className="text-gray-600">
                  <span className="font-medium text-gray-900">{subject.credits}</span> tiết/tuần
                </span>
                <span className="text-gray-600">
                  <span className="font-medium text-gray-900">{subject.teacherCount}</span> GV
                </span>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => handleEditSubject(subject)}
                  className="flex-1 px-3 py-2 text-sm bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors flex items-center justify-center gap-1"
                >
                  <Edit className="w-4 h-4" />
                  Sửa
                </button>
                <button
                  onClick={() => handleDeleteSubject(subject.id)}
                  className="px-3 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {filteredSubjects.length === 0 && (
        <div className="bg-white rounded-xl p-12 text-center shadow-sm border border-gray-100">
          <p className="text-gray-500">Không tìm thấy môn học nào</p>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingSubject ? "Chỉnh sửa môn học" : "Thêm môn học mới"}
        size="md"
      >
        <form onSubmit={handleSaveSubject} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Tên môn học <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="name"
              defaultValue={editingSubject?.name || ""}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              placeholder="Toán"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Mã môn <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="code"
              defaultValue={editingSubject?.code || ""}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              placeholder="MATH"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Mô tả
            </label>
            <textarea
              name="description"
              defaultValue={editingSubject?.description || ""}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none resize-none"
              placeholder="Mô tả về môn học..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Số tiết/tuần <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              name="credits"
              defaultValue={editingSubject?.credits || 3}
              min="1"
              max="10"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Màu sắc <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-4 gap-2">
              {colorOptions.map(option => (
                <label key={option.value} className="flex items-center gap-2 cursor-pointer p-2 border border-gray-200 rounded-lg hover:bg-gray-50">
                  <input
                    type="radio"
                    name="color"
                    value={option.value}
                    defaultChecked={editingSubject?.color === option.value}
                    className="sr-only peer"
                    required
                  />
                  <div className={`w-6 h-6 ${option.class} rounded-full peer-checked:ring-2 peer-checked:ring-offset-2 peer-checked:ring-blue-500`}></div>
                  <span className="text-xs text-gray-700">{option.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              {editingSubject ? "Cập nhật" : "Thêm mới"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Subjects;
