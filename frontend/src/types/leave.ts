import type { LeaveStatus } from "./common";

export interface LeaveRow {
  id: number;
  studentId: number;
  startDate: string;
  endDate: string | null;
  /** Sáng / Chiều / Cả ngày — chỉ hiện trong form của phụ huynh. */
  session?: string | null;
  reason: string;
  status: LeaveStatus | string;
  student?: {
    id: number;
    name: string;
    studentCode: string;
    classId?: number | null;
  };
  /** Chỉ điền khi role là GVCN/Admin xem inbox. */
  parent?: {
    id: number;
    fullName: string;
    phone: string;
    user?: { email: string };
  };
}
