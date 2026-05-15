import type { AccountStatus, StudyStatus } from "./common";

/**
 * Hồ sơ học sinh dùng chung cho danh sách + form. `studentCode` không bắt buộc
 * khi tạo mới (chưa cấp), nên để optional.
 */
export interface Student {
  id: number;
  studentCode?: string;
  intakeYear?: number;
  majorCode?: string;
  name: string;
  dateOfBirth: string;
  gender: string;
  address: string;
  phone: string;
  email: string;
  className: string;
  parentName: string;
  parentPhone: string;
  avatar?: string;
  accountActive?: boolean;
  accountStatus?: AccountStatus;
  studyStatus?: StudyStatus;
  hasLoggedIn?: boolean;
  lastLoginAt?: string | null;
  /** ISO — có khi accountStatus = DELETED; sau 30 ngày hệ thống xóa vĩnh viễn */
  accountDeletedAt?: string | null;
}

/** Mô tả ngắn gọn hiện trên dropdown / list nhỏ. */
export interface StudentSummary {
  id: number;
  name: string;
  studentCode: string;
  className?: string | null;
}
