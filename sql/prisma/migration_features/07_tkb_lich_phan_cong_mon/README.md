# Thời khóa biểu, lịch phân công, môn theo khối

| Thư mục trong `../migrations/` | Mô tả ngắn |
|--------------------------------|------------|
| `20260415090000_add_timetable_table` | Bảng `Timetable` |
| `20260415150000_timetable_fixed_period_slots` | Tiết cố định TKB |
| `20260415151000_schedule_backfill_fixed_period_times` | Backfill giờ tiết |
| `20260511163000_subject_grade` | Môn học — khối (10/11/12) |
| `20260512120000_schedule_history` | Lịch sử thay đổi TKB |
| `20260512140000_schedule_effective_dates` | Ngày hiệu lực tiết học |

Mỗi dòng trong bảng trên có thư mục con **cùng tên** trong thư mục này; bên trong là `migration.sql` (bản sao từ `../migrations/`).
