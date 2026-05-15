# Giáo viên — hồ sơ, bộ môn, điểm danh GV, QR

| Thư mục trong `../migrations/` | Mô tả ngắn |
|--------------------------------|------------|
| `20260419133000_teacher_work_status` | Trạng thái công tác |
| `20260419143000_teacher_documents` | Tài liệu GV |
| `20260419150000_teacher_department_head` | Tổ trưởng / bộ môn |
| `20260420120000_teacher_account_system` | Tài khoản hệ thống GV |
| `20260421100000_teacher_checkin_public_qr` | Check-in & QR công khai |

Mỗi dòng trong bảng trên có thư mục con **cùng tên** trong thư mục này; bên trong là `migration.sql` (bản sao từ `../migrations/`).
