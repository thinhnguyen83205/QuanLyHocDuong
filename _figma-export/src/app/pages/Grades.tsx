import { useState } from "react";
import { Search, Download, Filter, TrendingUp, TrendingDown, Minus, Edit } from "lucide-react";

interface Grade {
  studentId: number;
  studentName: string;
  className: string;
  subject: string;
  score15min: number | null;
  scoreMid: number | null;
  scoreFinal: number | null;
  average: number | null;
}

const Grades = () => {
  const [selectedClass, setSelectedClass] = useState("10A1");
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  const classes = ["10A1", "10A2", "10B1", "11A1", "11B2", "12A3"];
  const subjects = ["Tất cả", "Toán", "Văn", "Tiếng Anh", "Vật lý", "Hóa học"];

  const grades: Grade[] = [
    { studentId: 1, studentName: "Nguyễn Văn An", className: "10A1", subject: "Toán", score15min: 8.5, scoreMid: 9.0, scoreFinal: 9.5, average: 9.1 },
    { studentId: 1, studentName: "Nguyễn Văn An", className: "10A1", subject: "Văn", score15min: 7.0, scoreMid: 7.5, scoreFinal: 8.0, average: 7.6 },
    { studentId: 1, studentName: "Nguyễn Văn An", className: "10A1", subject: "Tiếng Anh", score15min: 9.0, scoreMid: 9.5, scoreFinal: 9.5, average: 9.4 },
    { studentId: 2, studentName: "Trần Thị Bình", className: "10A1", subject: "Toán", score15min: 9.0, scoreMid: 9.5, scoreFinal: 9.5, average: 9.4 },
    { studentId: 2, studentName: "Trần Thị Bình", className: "10A1", subject: "Văn", score15min: 8.5, scoreMid: 9.0, scoreFinal: 9.0, average: 8.9 },
    { studentId: 2, studentName: "Trần Thị Bình", className: "10A1", subject: "Tiếng Anh", score15min: 8.0, scoreMid: 8.5, scoreFinal: 9.0, average: 8.6 },
    { studentId: 3, studentName: "Lê Văn Cường", className: "10A1", subject: "Toán", score15min: 7.5, scoreMid: 8.0, scoreFinal: 8.5, average: 8.1 },
    { studentId: 3, studentName: "Lê Văn Cường", className: "10A1", subject: "Văn", score15min: 6.5, scoreMid: 7.0, scoreFinal: 7.5, average: 7.1 },
    { studentId: 3, studentName: "Lê Văn Cường", className: "10A1", subject: "Tiếng Anh", score15min: 7.0, scoreMid: 7.5, scoreFinal: 8.0, average: 7.6 },
  ];

  const filteredGrades = grades.filter(grade => {
    const matchesClass = grade.className === selectedClass;
    const matchesSubject = selectedSubject === "all" || grade.subject === selectedSubject;
    const matchesSearch = grade.studentName.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesClass && matchesSubject && matchesSearch;
  });

  const groupedByStudent = filteredGrades.reduce((acc, grade) => {
    if (!acc[grade.studentId]) {
      acc[grade.studentId] = {
        studentName: grade.studentName,
        grades: []
      };
    }
    acc[grade.studentId].grades.push(grade);
    return acc;
  }, {} as Record<number, { studentName: string; grades: Grade[] }>);

  const calculateOverallAverage = (studentGrades: Grade[]) => {
    const validAverages = studentGrades.filter(g => g.average !== null).map(g => g.average!);
    if (validAverages.length === 0) return null;
    return (validAverages.reduce((sum, avg) => sum + avg, 0) / validAverages.length).toFixed(1);
  };

  const getGradeColor = (score: number | null) => {
    if (score === null) return "text-gray-400";
    if (score >= 9.0) return "text-green-600 font-semibold";
    if (score >= 8.0) return "text-blue-600 font-medium";
    if (score >= 6.5) return "text-yellow-600";
    if (score >= 5.0) return "text-orange-600";
    return "text-red-600 font-medium";
  };

  const getPerformanceIcon = (average: number | null) => {
    if (average === null) return <Minus className="w-4 h-4 text-gray-400" />;
    if (average >= 8.0) return <TrendingUp className="w-4 h-4 text-green-600" />;
    if (average >= 6.5) return <Minus className="w-4 h-4 text-yellow-600" />;
    return <TrendingDown className="w-4 h-4 text-red-600" />;
  };

  const classStats = {
    totalStudents: Object.keys(groupedByStudent).length,
    excellent: Object.values(groupedByStudent).filter(s => {
      const avg = calculateOverallAverage(s.grades);
      return avg !== null && parseFloat(avg) >= 9.0;
    }).length,
    good: Object.values(groupedByStudent).filter(s => {
      const avg = calculateOverallAverage(s.grades);
      return avg !== null && parseFloat(avg) >= 8.0 && parseFloat(avg) < 9.0;
    }).length,
    average: Object.values(groupedByStudent).filter(s => {
      const avg = calculateOverallAverage(s.grades);
      return avg !== null && parseFloat(avg) >= 6.5 && parseFloat(avg) < 8.0;
    }).length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Quản lý điểm số</h2>
          <p className="text-gray-600 mt-1">Học kỳ I - Năm học 2025-2026</p>
        </div>
        <button className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm">
          <Download className="w-5 h-5" />
          Xuất báo cáo
        </button>
      </div>

      {/* Stats */}
      <div className="grid md:grid-cols-4 gap-6">
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Tổng số học sinh</p>
              <p className="text-3xl font-bold text-gray-900 mt-2">{classStats.totalStudents}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Giỏi (≥9.0)</p>
              <p className="text-3xl font-bold text-green-600 mt-2">{classStats.excellent}</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Khá (8.0-8.9)</p>
              <p className="text-3xl font-bold text-blue-600 mt-2">{classStats.good}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Trung bình (6.5-7.9)</p>
              <p className="text-3xl font-bold text-yellow-600 mt-2">{classStats.average}</p>
            </div>
            <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center">
              <Minus className="w-6 h-6 text-yellow-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Tìm kiếm học sinh..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
          </div>
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          >
            {classes.map(cls => (
              <option key={cls} value={cls}>Lớp {cls}</option>
            ))}
          </select>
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

      {/* Grades Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">STT</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Học sinh</th>
                {selectedSubject === "all" ? (
                  <>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Môn học</th>
                  </>
                ) : null}
                <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Điểm 15 phút</th>
                <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Điểm giữa kỳ</th>
                <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Điểm cuối kỳ</th>
                <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Trung bình</th>
                <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Xếp loại</th>
                <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {Object.entries(groupedByStudent).map(([studentId, student], index) => {
                const overallAvg = calculateOverallAverage(student.grades);
                return student.grades.map((grade, gradeIndex) => (
                  <tr key={`${studentId}-${gradeIndex}`} className="hover:bg-gray-50">
                    {gradeIndex === 0 && (
                      <>
                        <td className="py-3 px-4 text-sm text-gray-600" rowSpan={student.grades.length}>
                          {index + 1}
                        </td>
                        <td className="py-3 px-4" rowSpan={student.grades.length}>
                          <div className="flex items-center gap-3">
                            <img
                              src={`https://ui-avatars.com/api/?name=${student.studentName.replace(/\s/g, '+')}&background=random&color=fff`}
                              alt={student.studentName}
                              className="w-10 h-10 rounded-full"
                            />
                            <div>
                              <p className="font-medium text-gray-900">{student.studentName}</p>
                              <p className="text-sm text-gray-500">{selectedClass}</p>
                            </div>
                          </div>
                        </td>
                      </>
                    )}
                    {selectedSubject === "all" && (
                      <td className="py-3 px-4">
                        <span className="inline-block px-2 py-1 bg-blue-100 text-blue-700 rounded text-sm">
                          {grade.subject}
                        </span>
                      </td>
                    )}
                    <td className={`py-3 px-4 text-center text-sm ${getGradeColor(grade.score15min)}`}>
                      {grade.score15min ?? "-"}
                    </td>
                    <td className={`py-3 px-4 text-center text-sm ${getGradeColor(grade.scoreMid)}`}>
                      {grade.scoreMid ?? "-"}
                    </td>
                    <td className={`py-3 px-4 text-center text-sm ${getGradeColor(grade.scoreFinal)}`}>
                      {grade.scoreFinal ?? "-"}
                    </td>
                    <td className={`py-3 px-4 text-center text-sm ${getGradeColor(grade.average)}`}>
                      {grade.average?.toFixed(1) ?? "-"}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {getPerformanceIcon(grade.average)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button className="p-1.5 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                        <Edit className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ));
              })}
            </tbody>
          </table>
        </div>

        {Object.keys(groupedByStudent).length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">Không tìm thấy dữ liệu điểm</p>
          </div>
        )}
      </div>

      {/* Grade Legend */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
        <h3 className="text-sm font-semibold text-gray-900 mb-4">Thang điểm đánh giá:</h3>
        <div className="grid md:grid-cols-5 gap-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-green-500 rounded-full"></div>
            <span className="text-sm text-gray-700">Giỏi: 9.0 - 10</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
            <span className="text-sm text-gray-700">Khá: 8.0 - 8.9</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
            <span className="text-sm text-gray-700">TB: 6.5 - 7.9</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
            <span className="text-sm text-gray-700">Yếu: 5.0 - 6.4</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-red-500 rounded-full"></div>
            <span className="text-sm text-gray-700">Kém: &lt; 5.0</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Grades;
