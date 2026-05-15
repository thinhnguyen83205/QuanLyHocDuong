/**
 * Trả về class Tailwind theo trạng thái xin nghỉ:
 * APPROVED → xanh, REJECTED → đỏ, còn lại → vàng (PENDING).
 */
export function leaveStatusColor(status: string): string {
  if (status === "APPROVED") return "text-green-700";
  if (status === "REJECTED") return "text-red-600";
  return "text-amber-700";
}

/** Map nhãn trạng thái xin nghỉ sang tiếng Việt. */
export function leaveStatusLabel(status: string): string {
  if (status === "APPROVED") return "Đã duyệt";
  if (status === "REJECTED") return "Từ chối";
  if (status === "PENDING") return "Chờ duyệt";
  return status;
}

/**
 * Class badge cho cấp độ thành tích (NATIONAL > PROVINCE > DISTRICT > SCHOOL).
 */
export function achievementLevelBadgeClass(level: string): string {
  if (level === "NATIONAL") return "bg-red-100 text-red-700";
  if (level === "PROVINCE") return "bg-blue-100 text-blue-700";
  if (level === "DISTRICT") return "bg-indigo-100 text-indigo-700";
  return "bg-gray-100 text-gray-700";
}

/** Tiếng Việt: cấp quốc gia / tỉnh / quận-huyện / trường. */
export function achievementLevelLabel(level: string): string {
  if (level === "NATIONAL") return "Cấp quốc gia";
  if (level === "PROVINCE") return "Cấp tỉnh";
  if (level === "DISTRICT") return "Cấp quận/huyện";
  return "Cấp trường";
}
