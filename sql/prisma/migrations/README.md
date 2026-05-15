# Thư mục migrations (Prisma)

Các migration **phải** nằm trực tiếp dưới `migrations/`, dạng `YYYYMMDDHHMMSS_ten_mo_ta/migration.sql`.  
Prisma Migrate (`migrate dev`, `migrate deploy`) **không** hỗ trợ migration lồng trong thư mục con theo chức năng — nếu chuyển các thư mục timestamp vào subfolder, lệnh migrate sẽ không còn nhận đúng lịch sử.

**Phân nhóm theo chức năng (kèm bản sao `migration.sql` để đọc nhanh):** [`../migration_features/`](../migration_features/README.md).
