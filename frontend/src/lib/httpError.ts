import axios from "axios";

/**
 * Trích message từ axios error theo envelope chuẩn `{ success, message, code }`,
 * fallback về `error` (response cũ) hoặc rỗng. Dùng để hiển thị inline (không alert).
 */
export function extractApiErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: unknown; error?: unknown } | undefined;
    const msg = data?.message ?? data?.error;
    if (msg != null && msg !== "") return String(msg);
  }
  if (typeof err === "object" && err !== null && "response" in err) {
    const data = (err as { response?: { data?: { message?: unknown; error?: unknown } } }).response?.data;
    const msg = data?.message ?? data?.error;
    if (msg != null && msg !== "") return String(msg);
  }
  return "";
}

export function alertApiError(err: unknown, fallback: string, title = "Lỗi") {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const msg = (err.response?.data as { error?: string } | undefined)?.error;

    if (err.code === "ERR_NETWORK" || err.message === "Network Error") {
      alert(
        "Không kết nối được backend. Chạy: npm run dev (ở thư mục gốc) hoặc npm run dev:backend (port 3000) rồi thử lại."
      );
      return;
    }

    if (status === 401) {
      alert(
        msg
          ? `${title}: ${msg}`
          : `${title}: Phiên đăng nhập hết hạn hoặc chưa đăng nhập. Hãy đăng xuất và đăng nhập lại (cần token API).`
      );
      return;
    }

    if (status === 403) {
      alert(msg ? `${title}: ${msg}` : `${title}: Bạn không có quyền thực hiện thao tác này.`);
      return;
    }

    if (status === 404) {
      alert(
        msg
          ? `${title}: ${msg}\n\nNếu là API mới: hãy restart backend (npm run dev:backend) sau khi cập nhật code.`
          : `${title}: Không tìm thấy API (404). Restart backend (npm run dev:backend) và thử lại.`
      );
      return;
    }

    if (msg) {
      alert(`${title}: ${msg}`);
      return;
    }

    if (status != null) {
      alert(`${title}: Lỗi HTTP ${status}`);
      return;
    }
  }
  alert(fallback);
}
