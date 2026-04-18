/**
 * Đủ 7 vai trò theo đặc tả: quản trị, BGH, GV, kế toán, văn phòng, HS, PH.
 * @type {readonly string[]}
 */
const SEVEN_ROLES = Object.freeze(['ADMIN', 'BGH', 'TEACHER', 'ACCOUNTANT', 'STAFF', 'STUDENT', 'PARENT']);

/** Ban giám hiệu + quản trị — khóa kỳ, cấu hình lớn */
const LEADERSHIP = Object.freeze(['ADMIN', 'BGH']);

/** Xem báo cáo / xuất dữ liệu tổng hợp */
const REPORT_READ = Object.freeze(['ADMIN', 'BGH', 'TEACHER', 'ACCOUNTANT', 'STAFF']);

/** Xuất file async (job) */
const EXPORT_JOBS = Object.freeze(['ADMIN', 'BGH', 'ACCOUNTANT']);

/** Nhân sự / văn phòng — xem HS, lớp, TKB (đọc) */
const OFFICE_READ = Object.freeze(['ADMIN', 'BGH', 'STAFF', 'ACCOUNTANT', 'TEACHER']);

/** Quản lý hồ sơ GV/HS/môn (ghi) — không gồm kế toán */
const ACADEMIC_WRITE = Object.freeze(['ADMIN', 'BGH', 'TEACHER']);

/** Chỉ siêu quản trị (mật khẩu, khóa tài khoản) */
const SUPER_ADMIN_ONLY = Object.freeze(['ADMIN']);

module.exports = {
  SEVEN_ROLES,
  LEADERSHIP,
  REPORT_READ,
  EXPORT_JOBS,
  OFFICE_READ,
  ACADEMIC_WRITE,
  SUPER_ADMIN_ONLY,
};
