export interface Class {
  id: number;
  name: string;
  grade: string | number;
  teacher: string;
  homeroomTeacher?: string;
  studentCount?: number;
  capacity: number;
  room: string;
}
