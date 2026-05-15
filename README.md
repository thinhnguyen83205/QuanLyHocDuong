# qlHocduong — Hệ thống quản lý trường học

Monorepo **quản lý trường học** (tiếng Việt): học sinh, giáo viên, lớp, môn học, thời khóa biểu, điểm danh, nhập điểm theo học kỳ, khóa điểm, thành tích, đơn nghỉ phụ huynh, kháng cáo điểm, báo cáo / học bạ, tài khoản phụ huynh, v.v.

| Thành phần | Công nghệ |
|-------------|-----------|
| **Frontend** | React 18, TypeScript, Vite 6, React Router 7, Tailwind CSS 4, Axios, Socket.IO client |
| **Backend** | Node.js (Express 5), JWT, Socket.IO, Prisma ORM, PostgreSQL |
| **Tuỳ chọn** | Redis (job xuất báo cáo), Docker Compose cho PostgreSQL + Redis |

API REST dưới tiền tố **`/api/v1`** (có alias `/api` phía server). Frontend dev dùng **proxy Vite** chuyển `/api` → backend.

---

## Yêu cầu môi trường

- **Node.js** (khuyến nghị bản LTS)
- **PostgreSQL 16** (cục bộ hoặc qua Docker)
- **Docker Desktop** (tuỳ chọn, nếu dùng `docker compose` trong repo)
- **npm** đi kèm Node

---

## Cấu trúc thư mục (tóm tắt)

```
qlHocduong/
├── backend/              # API Express, Prisma client, load-env, .env
├── frontend/             # SPA Vite + React
├── sql/prisma/
│   ├── schema.prisma     # Schema nguồn (PostgreSQL)
│   ├── seed.js           # Seed dữ liệu mẫu / vai trò
│   ├── migrations/       # Lịch sử migration — BẮT BUỘC cho Prisma Migrate
│   └── migration_features/  # Bản sao SQL + README theo nhóm nghiệp vụ (chỉ tra cứu)
├── docker-compose.yml    # PostgreSQL + Redis
├── package.json          # Script gốc monorepo
└── README.md             # File này
```

**Lưu ý:** Không xóa `sql/prisma/migrations/`. Thư mục `migration_features/` không thay thế được cho `migrate deploy`.

---

## Thư viện và công cụ (theo `package.json`)

Phiên bản cụ thể có thể thay đổi theo `package-lock.json`; bảng dưới ghi **tên gói** và vai trò chính trong dự án.

### Gốc repo (`qlHocduong/package.json`)

| Gói | Vai trò |
|-----|---------|
| `@prisma/client` | Client ORM dùng chung (script/tooling từ gốc nếu cần) |
| `prisma` | CLI Prisma (generate / migrate) khi gọi `npm run db:*` từ gốc |
| `concurrently` | Chạy song song backend + frontend (`npm run dev`) |
| `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals` | Lint JS/TS/TSX toàn repo (`npm run lint`) |
| `prettier` | Định dạng mã (`npm run format`) |

Các lệnh `npm run db:*` từ gốc repo thực thi trong **`backend/`** (Prisma đọc `backend/.env`). Các gói `prisma` / `@prisma/client` ở gốc giúp đồng bộ phiên bản toolchain với backend khi cài dependency monorepo.

### Backend (`backend/package.json`)

| Gói | Vai trò |
|-----|---------|
| `@prisma/client` | Truy vấn PostgreSQL qua schema Prisma |
| `prisma` (dev) | CLI migrate/generate trong thư mục backend |
| `express` | HTTP API, router, middleware |
| `dotenv` | Nạp `backend/.env` (kèm `load-env.js` trước Prisma) |
| `cors` | Cho phép origin (tuỳ cấu hình) |
| `helmet` | Header bảo mật HTTP |
| `express-rate-limit` | Giới hạn tần suất request |
| `jsonwebtoken` | JWT đăng nhập / refresh |
| `bcrypt` | Băm mật khẩu |
| `multer` | Upload file (hồ sơ, ảnh, …) |
| `socket.io` | WebSocket / realtime (thông báo, v.v.) |
| `ioredis` | Client Redis (job xuất báo cáo khi có `REDIS_URL`) |
| `qrcode` | Sinh ảnh QR (học sinh, giáo viên) |
| `xlsx` | Đọc/ghi Excel (import học sinh, export) |

### Frontend (`frontend/package.json`)

| Gói | Vai trò |
|-----|---------|
| `react`, `react-dom` | UI component |
| `react-router` | Định tuyến SPA (`createBrowserRouter`) |
| `vite`, `@vitejs/plugin-react` | Dev server, build, Fast Refresh |
| `typescript` | Kiểm tra kiểu (`npm run typecheck`) |
| `@types/node`, `@types/react`, `@types/react-dom` | Định nghĩa kiểu cho TS |
| `tailwindcss`, `@tailwindcss/vite` | CSS utility, plugin Vite |
| `axios` | Gọi REST API (`/api/v1`) |
| `socket.io-client` | Kết nối realtime với backend |
| `framer-motion` | Animation giao diện |
| `lucide-react` | Icon |
| `clsx`, `tailwind-merge` | Gộp className động (Tailwind) |
| `html5-qrcode` | Quét QR (điểm danh / thẻ) |

### Hạ tầng & runtime (không nằm trong npm)

| Thành phần | Ghi chú |
|-------------|---------|
| **Node.js** | Runtime backend và công cụ build frontend |
| **PostgreSQL** | CSDL chính (Prisma) |
| **Redis** | Tuỳ chọn; Docker image `redis:7-alpine` trong `docker-compose.yml` |
| **Docker** | Ảnh `postgres:16-alpine` cho DB dev |

---

## Chạy nhanh (development)

### 1. Cơ sở dữ liệu

**Cách A — Docker (khuyến nghị khi máy đã cài Docker):**

```bash
docker compose up -d
```

Tạo PostgreSQL (`localhost:5432`, DB `qlhocduong`, user/pass `postgres`) và Redis (`6379`). Chi tiết xem comment trong `docker-compose.yml`.

**Cách B — PostgreSQL đã cài sẵn:** tạo database `qlhocduong` và cập nhật `DATABASE_URL` trong `backend/.env`.

### 2. Biến môi trường backend

Sao chép `backend/.env.example` thành `backend/.env` (Windows: `copy backend\.env.example backend\.env`, Linux/macOS: `cp backend/.env.example backend/.env`).

Chỉnh `DATABASE_URL`, `JWT_SECRET`, tuỳ chọn `REDIS_URL`, `PUBLIC_APP_URL` (URL frontend để QR / link). Xem gợi ý trong `backend/.env.example`.

### 3. Cài gói và migrate + seed

Thực hiện **sau** khi PostgreSQL đã chạy (mục 1) và file **`backend/.env`** đã tồn tại với `DATABASE_URL` đúng (mục 2). Mọi lệnh `npm run db:*` dưới đây nên chạy từ **thư mục gốc** repo (`qlHocduong/`), vì script trong `package.json` gốc gọi tiếp `npm run … --prefix backend`.

#### 3.1. Cài dependency (Node modules)

Cần cài **ba** nơi: gốc repo, `backend/`, `frontend/` (mỗi nơi có `package.json` riêng).

**Một lần (gộp lệnh, từ thư mục gốc):**

```bash
npm install
cd backend && npm install && cd ../frontend && npm install && cd ..
```

**Hoặc từng bước (dễ đọc, cũng từ thư mục gốc):**

```bash
npm install
cd backend
npm install
cd ../frontend
npm install
cd ..
```

- **`npm install` ở gốc:** cài `concurrently`, ESLint, Prettier, Prisma CLI dùng cho script `db:*` và `lint`/`format` toàn repo.
- **`backend/npm install`:** cài Express, Prisma Client, bcrypt, v.v. — **bắt buộc** trước khi chạy Prisma hoặc `npm run dev` backend.
- **`frontend/npm install`:** cài React, Vite, Tailwind — **bắt buộc** trước khi `npm run dev` frontend.

Sau khi clone mới hoặc đổi nhánh có thay đổi `package.json` / `package-lock.json`, nên chạy lại `npm install` tại các thư mục tương ứng.

#### 3.2. Sinh Prisma Client (`db:generate`)

```bash
npm run db:generate
```

- Đọc `sql/prisma/schema.prisma`, ghi client vào `backend/node_modules/.prisma/client` (và tương thích với `@prisma/client` trong `backend/`).
- Chạy **mỗi lần** schema Prisma thay đổi, hoặc lần đầu sau clone nếu chưa generate.
- **Không** cần DB đang chạy; chỉ cần đã cài dependency backend và có file schema.

#### 3.3. Áp migration lên database (`db:migrate`)

```bash
npm run db:migrate
```

- Tương đương trong `backend/`: `prisma migrate dev` (có `load-env.js` nên đọc `backend/.env`).
- **Cần** PostgreSQL reachable qua `DATABASE_URL` và database đã tạo (ví dụ `qlhocduong`).
- Lần đầu trên DB trống: Prisma sẽ áp tuần tự toàn bộ thư mục trong `sql/prisma/migrations/`, đồng thời ghi bảng `_prisma_migrations`.
- Nếu Prisma hỏi tên migration khi bạn vừa đổi schema (tạo migration mới): đặt tên mô tả ngắn; còn chỉ muốn **đồng bộ DB với code đã có migration** trên máy clone, thường không cần tạo file migration mới — chỉ cần DB sạch hoặc đã khớp lịch sử.

Môi trường **chỉ deploy** (CI/production, không sửa schema): trong `backend/` dùng `npm run db:deploy` thay cho `db:migrate`.

#### 3.4. Seed dữ liệu mẫu (`db:seed`)

```bash
npm run db:seed
```

- Chạy `sql/prisma/seed.js` (cấu hình trong `backend/package.json` → `prisma.seed`).
- Tạo dữ liệu minh hoạ (lớp, học sinh, giáo viên, học kỳ, v.v.) và **tài khoản đăng nhập thử** — xem trực tiếp trong `seed.js` để biết email/mật khẩu mặc định (đừng dùng mật khẩu mẫu trên môi trường thật).
- Nên chạy **sau** `db:migrate` để đã có đủ bảng. Seed có thể được viết để chạy lại an toàn một phần; nếu gặp lỗi trùng dữ liệu duy nhất, xem log và có thể cần reset DB dev rồi migrate + seed lại.

#### 3.5. Thứ tự tóm tắt

1. DB lên + `backend/.env` đúng `DATABASE_URL`  
2. `npm install` (gốc, backend, frontend)  
3. `npm run db:generate`  
4. `npm run db:migrate`  
5. `npm run db:seed`

**Lỗi thường gặp:** `P1001` / connection refused → kiểm tra PostgreSQL và cổng trong `DATABASE_URL`. `Can't reach database` → user/password/database name. Sau khi sửa `.env`, chạy lại bước migrate/seed tương ứng.


```bash
npm run dev
```

Hoặc tách cửa sổ terminal:

```bash
npm run dev:backend    # mặc định http://localhost:3000
npm run dev:frontend   # mặc định http://localhost:5173
```

Mở trình duyệt: **`http://localhost:5173`**. Luôn có backend khi các trang gọi API.

---

## Script hữu ích (từ thư mục gốc)

| Lệnh | Mô tả |
|------|--------|
| `npm run dev` | Backend + frontend song song (`concurrently`) |
| `npm run dev:backend` / `npm run dev:frontend` | Chỉ một phía |
| `npm run backend:start` | Chạy production build backend (`node …/server.js`) |
| `npm run build` | Build frontend → `frontend/dist/` |
| `npm run typecheck` | Kiểm tra TypeScript frontend |
| `npm run db:generate` | `prisma generate` |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:seed` | `prisma db seed` |
| `npm run lint` / `npm run format` | ESLint / Prettier toàn repo |

Trong `backend/`: `npm run db:deploy` cho môi trường chỉ áp migration (`migrate deploy`).

---

## Frontend (chi tiết kỹ thuật)

- **Cổng:** 5173 (Vite mặc định).
- **Proxy:** trong `frontend/vite.config.ts`, request bắt đầu bằng `/api` được chuyển tới `http://localhost:3000` (đổi `target` nếu đổi cổng backend).
- **HTTP:** `frontend/src/lib/api.ts` — `baseURL: '/api/v1/'`, refresh token khi 401.
- **Envelope:** một số API trả `{ success, data }` — unwrap qua `apiEnvelope.ts`.

### Định tuyến chính

| Đường dẫn | Mô tả |
|-----------|--------|
| `/login` | Đăng nhập |
| `/` | Dashboard |
| `/students`, `/students/:id/card` | Học sinh, thẻ |
| `/teachers`, `/teachers/:id/card` | Giáo viên, thẻ |
| `/classes`, `/classes/:id` | Lớp, chi tiết + điểm danh |
| `/subjects` | Môn học |
| `/schedule` | Thời khóa biểu |
| `/grades` | Điểm, nhập điểm, thành tích, thống kê |
| `/attendance/scan` | Quét điểm danh |
| `/student/profile` | Hồ sơ học sinh (theo vai trò) |
| `/parent`, `/parent/leave` | Phụ huynh, đơn nghỉ |
| `/leave-inbox` | Hộp thư đơn nghỉ (GVCN / điều hành) |
| `/parent-accounts` | Quản lý tài khoản phụ huynh |
| `/grade-appeals` | Kháng cáo điểm |
| `/reports` | Báo cáo / học bạ |
| `/gv/:teacherCode` | Trang công khai theo mã GV (QR) |

Build production: `cd frontend && npm run build` hoặc `npm run build` từ gốc. Triển khai thật cần reverse proxy phục vụ `dist/` và chuyển `/api` về backend.

---

## Backend (chi tiết kỹ thuật)

- **Cổng:** `PORT` trong `.env` (mặc định 3000).
- **Entry:** `backend/src/server.js` — HTTP + Socket.IO; có tác vụ định kỳ (ví dụ chốt khóa điểm quá hạn, dọn học sinh xóa mềm quá 30 ngày).
- **Prisma:** `backend/package.json` trỏ `schema` tới `../sql/prisma/schema.prisma`, seed `../sql/prisma/seed.js`.

---

## Cơ sở dữ liệu và migration

- Schema định nghĩa tại **`sql/prisma/schema.prisma`**.
- Migration chuẩn Prisma nằm trong **`sql/prisma/migrations/`** — không di chuyển vào subfolder (giới hạn của Prisma Migrate). Đọc thêm `sql/prisma/migrations/README.md`.
- **`sql/prisma/migration_features/`** nhóm file SQL theo chức năng để đọc nhanh; **không** dùng làm nguồn migrate.

---

## Gợi ý xử lý sự cố

| Hiện tượng | Hướng xử lý |
|------------|-------------|
| Lỗi kết nối API / Network Error | Kiểm tra backend đã chạy và đúng cổng; proxy Vite trỏ đúng `target`. |
| Prisma không kết nối DB | Kiểm tra `DATABASE_URL`, PostgreSQL đã listen, firewall. |
| Migrate lệch sau khi clone | `npm run db:migrate` hoặc trên staging/production `cd backend && npm run db:deploy`. |
| CORS khi dev | Trình duyệt gọi qua cùng origin (Vite + proxy `/api`), thường không cần mở CORS cho localhost frontend. |

---

## Bản quyền và đóng góp

Dự án `private` theo `package.json`. Quy ước format: `npm run format`; chất lượng code: `npm run lint` / `npm run typecheck` trước khi gửi thay đổi.
