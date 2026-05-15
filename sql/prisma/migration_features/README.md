# Phân nhóm migration theo chức năng

Đây là **bản đồ tra cứu**: mỗi thư mục con tương ứng một nhóm nghiệp vụ, bên trong có `README.md` và **bản sao** `migration.sql` theo cấu trúc `<timestamp_ten_migration>/migration.sql` (cùng tên thư mục với [`../migrations/`](../migrations/)).

- **Nguồn chuẩn cho Prisma** vẫn chỉ là `../migrations/` — khi thêm/sửa migration hãy chỉnh ở đó rồi **đồng bộ lại** bản sao trong `migration_features/` (nếu cần giữ hai nơi khớp nhau).
- **Không** di chuyển hay đổi tên thư mục trong `../migrations/` — tránh vỡ lịch sử trên DB đã deploy.
- **Không** ảnh hưởng tới ứng dụng hay `schema.prisma` (Prisma không đọc thư mục này).

Thứ tự áp dụng trên DB vẫn theo **tên thư mục timestamp** trong `migrations/`, không theo số thứ tự folder ở đây.
