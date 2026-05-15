-- Migration riêng: sau khi ACTIVE đã tồn tại trong enum (transaction trước đã commit)
UPDATE "Semester" SET status = 'ACTIVE' WHERE status = 'DRAFT';
