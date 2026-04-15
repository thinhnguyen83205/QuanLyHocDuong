/**
 * URL thẻ công khai (quét QR → /gv/:mã).
 * QUAN TRỌNG: Điện thoại không mở được "localhost" trên PC — khi test bằng điện thoại cùng Wi‑Fi,
 * đặt PUBLIC_APP_URL=http://<IP_máy_chạy_Vite>:5173 (vd. http://192.168.1.10:5173) rồi tải lại danh sách GV để tạo lại QR.
 * Có thể dùng thêm FRONTEND_PUBLIC_URL (alias).
 */
function getPublicTeacherCardUrl(teacherCode) {
  const code = String(teacherCode || '').trim();
  const base = (
    process.env.PUBLIC_APP_URL ||
    process.env.FRONTEND_PUBLIC_URL ||
    'http://localhost:5173'
  ).replace(/\/$/, '');
  if (!code) return base;
  return `${base}/gv/${encodeURIComponent(code)}`;
}

module.exports = { getPublicTeacherCardUrl };
