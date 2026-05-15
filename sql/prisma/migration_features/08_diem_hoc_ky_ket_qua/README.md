# Điểm nhập, học kỳ, kết quả / snapshot

| Thư mục trong `../migrations/` | Mô tả ngắn |
|--------------------------------|------------|
| `20260415162000_add_score_entry_system` | Hệ thống `ScoreEntry` |
| `20260415170000_scoreentry_add_semester_fk` | FK học kỳ trên điểm nhập |
| `20260415140000_semester_results_snapshot` | Snapshot kết quả học kỳ |
| `20260415190000_student_year_result_achievements_snapshot` | Snapshot thành tích năm |
| `20260422120000_semester_status_active` | Trạng thái học kỳ ACTIVE |
| `20260422120100_semester_status_active_backfill` | Backfill trạng thái học kỳ |
| `20260418023444_` | Chỉnh `ScoreEntry` (mặc định thời gian, index liên quan) |

Mỗi dòng trong bảng trên có thư mục con **cùng tên** trong thư mục này; bên trong là `migration.sql` (bản sao từ `../migrations/`).
