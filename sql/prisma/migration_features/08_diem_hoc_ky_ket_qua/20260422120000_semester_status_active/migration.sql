-- Chỉ thêm giá trị enum (PG yêu cầu commit trước khi dùng ACTIVE ở migration khác)
ALTER TYPE "SemesterStatus" ADD VALUE 'ACTIVE';
