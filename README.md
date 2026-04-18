# qlHocduong — Frontend

Ứng dụng web **quản lý trường học** (dashboard, học sinh, giáo viên, lớp, môn, thời khóa biểu, điểm, điểm danh). Giao diện tiếng Việt, layout sidebar + header, gọi API backend qua proxy **`/api/v1`** (REST chuẩn envelope; alias `/api` vẫn hoạt động trên server).

## Công nghệ

- **React 18** + **TypeScript**
- **Vite 6** (`@vitejs/plugin-react`)
- **React Router 7** (`createBrowserRouter`)
- **Tailwind CSS 4** (`@tailwindcss/vite`)
- **Axios** — HTTP client (`src/lib/api.ts`, `baseURL: '/api/v1/'`, refresh token + làm mới access khi 401)
- **Framer Motion** — animation nhẹ trên một số nút / thẻ
- **lucide-react** — icon

## Yêu cầu

- **Node.js** (khuyến nghị LTS)
- **Backend** chạy tại `http://localhost:3000` (trong `backend/`: `npm run dev` hoặc từ gốc repo `npm run dev:backend`) — Vite proxy chuyển tiếp mọi request bắt đầu bằng `/api` (gồm `/api/v1/...`) sang cổng này.

## Cài đặt

Trong thư mục `frontend/`:

```bash
npm install
```

## Chạy môi trường dev

```bash
npm run dev
```

Mặc định Vite mở ở cổng **5173** (xem terminal sau khi chạy). Trình duyệt: `http://localhost:5173`.

**Luôn bật backend** trước hoặc song song, nếu không các trang gọi API sẽ lỗi mạng.

Từ **thư mục gốc** monorepo (`qlHocduong/`):

```bash
npm run dev:frontend
# hoặc
npm run frontend:dev
```

## Build production

```bash
npm run build
```

Thư mục output: `dist/`. Preview build cục bộ:

```bash
npx vite preview
```

Trong production, cần cấu hình reverse proxy (Nginx, Caddy, …) để `/api` trỏ về cùng host API hoặc dùng biến môi trường build-time nếu bạn mở rộng cấu hình axios.

## Proxy API (dev)

Trong `vite.config.ts`, mọi đường dẫn bắt đầu bằng `/api` được proxy tới:

`http://localhost:3000`

Ví dụ: `GET /api/v1/classes` → `http://localhost:3000/api/v1/classes` (và `GET /api/classes` tương đương nhờ alias).

Đổi cổng backend thì sửa `server.proxy['/api'].target` trong `vite.config.ts`.

## Cấu trúc thư mục (rút gọn)

```
frontend/
├── index.html
├── vite.config.ts
├── src/
│   ├── main.tsx              # Entry + RouterProvider
│   ├── lib/
│   │   ├── api.ts            # Axios instance
│   │   ├── apiEnvelope.ts    # unwrap { success, data } từ backend
│   │   └── httpError.ts      # Thông báo lỗi API
│   ├── app/
│   │   ├── routes.tsx        # Định nghĩa route
│   │   ├── components/       # Layout, Sidebar, Card, Table, Modal, …
│   │   └── pages/            # Login, Dashboard, Students, Teachers, Classes, …
│   └── styles/
└── package.json
```

## Định tuyến chính

| Đường dẫn        | Mô tả              |
|------------------|--------------------|
| `/login`         | Đăng nhập          |
| `/`              | Dashboard          |
| `/students`      | Học sinh           |
| `/teachers`      | Giáo viên          |
| `/classes`       | Danh sách lớp      |
| `/classes/:id`   | Chi tiết lớp + điểm danh |
| `/subjects`      | Môn học            |
| `/schedule`      | Thời khóa biểu     |
| `/grades`        | Điểm               |

## Ghi chú API

- Một số endpoint class trả về envelope: `{ "success": true, "data": ... }`. Frontend dùng `unwrapData()` trong `src/lib/apiEnvelope.ts` để tương thích.
- Lỗi từ backend thường có dạng `{ "error": "..." }` — xử lý tập trung qua `alertApiError()`.

## Sự cố thường gặp

| Hiện tượng | Hướng xử lý |
|-------------|-------------|
| Network Error / không gọi được API | Kiểm tra backend đã `npm run dev` (trong `backend/`) và đúng cổng 3000. |
| CORS trong dev | Dev dùng proxy `/api`, không cần CORS từ browser nếu chỉ gọi qua proxy. |
| Trang trắng sau build | Kiểm tra `vite.config.ts` `base` nếu deploy dưới subpath. |

## Liên quan

- Backend & Prisma: thư mục `../backend/` (môi trường `.env`, `DATABASE_URL`, Prisma migrate/seed).
- Script gốc monorepo: `../package.json` (`dev:backend`, `backend:start`, `db:migrate`, `db:seed`, …).
