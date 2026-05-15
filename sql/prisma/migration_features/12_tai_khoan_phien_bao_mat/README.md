# Tài khoản người dùng, phiên, bảo mật

| Thư mục trong `../migrations/` | Mô tả ngắn |
|--------------------------------|------------|
| `20260417100000_user_account_security` | Bảo mật tài khoản (`User`) |
| `20260422100000_refresh_token_audit_log` | Refresh token / audit |
| `20260516120000_user_account_deleted_at` | Xoá mềm / `deletedAt` tài khoản |

Mỗi dòng trong bảng trên có thư mục con **cùng tên** trong thư mục này; bên trong là `migration.sql` (bản sao từ `../migrations/`).
