import axios from "axios";

export function alertApiError(err: unknown, fallback: string, title = "Lỗi") {
  if (axios.isAxiosError(err)) {
    const msg = (err.response?.data as { error?: string } | undefined)?.error;
    if (msg) {
      alert(`${title}: ${msg}`);
      return;
    }
    if (err.code === "ERR_NETWORK" || err.message === "Network Error") {
      alert(
        "Không kết nối được backend. Chạy: npm run dev:backend (port 3000) và thử lại."
      );
      return;
    }
  }
  alert(fallback);
}
