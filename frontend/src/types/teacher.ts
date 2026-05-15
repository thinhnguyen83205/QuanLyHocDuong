import type { AccountStatus, WorkStatus } from "./common";

export interface Teacher {
  id: number;
  /** Có thể chưa có trong form tạo mới. */
  teacherCode?: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  dateOfBirth: string;
  gender: string;
  address: string;
  qualifications: string;
  workStatus?: WorkStatus;
  isDepartmentHead?: boolean;
  departmentSubject?: string;
  assignedClasses: string[];
  avatar?: string;
  /** Đường dẫn tương đối /uploads/... — QR nhận diện (không dùng đăng nhập). */
  qrCodeUrl?: string | null;
  /** URL đầy đủ trùng nội dung QR — mở trên điện thoại khi cần. */
  publicProfileUrl?: string | null;
  accountStatus?: AccountStatus;
  accountActive?: boolean;
}

export interface TeacherOption {
  id: number;
  name: string;
  teacherCode: string;
}
