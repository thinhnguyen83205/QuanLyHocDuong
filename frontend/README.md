# qlHocduong Frontend - Huong dan day du

Tai lieu nay mo ta chi tiet cach cai dat, van hanh, va hieu luong chay cua frontend de du an co the su dung on dinh trong moi truong dev va production.

## 1) Frontend nay dung de lam gi?

`qlHocduong` frontend la giao dien web cho he thong quan ly truong hoc.  
Nghiep vu chinh:

- Dang nhap theo nhieu vai tro: `ADMIN`, `BGH`, `TEACHER`, `STUDENT`, `PARENT`, `STAFF`, `ACCOUNTANT`
- Quan ly hoc sinh, giao vien, lop, mon hoc, lich hoc, diem so
- Diem danh va quet QR
- Xu ly don xin nghi
- Phuc khao diem
- Xuat bao cao
- Thong bao realtime (socket) cho mot so tinh huong

Nguoi dung thao tac tren browser, frontend gui request den backend qua `/api`, va cap nhat UI theo du lieu backend tra ve.

## 2) Cong nghe va kien truc tong quan

### 2.1 Stack chinh

- React 18 + TypeScript
- Vite 6
- React Router 7
- Tailwind CSS 4
- Axios
- Socket.IO Client
- Framer Motion + lucide-react

### 2.2 Kien truc thu muc chinh

```text
frontend/
├── vite.config.ts
├── src/
│   ├── main.tsx
│   ├── app/
│   │   ├── App.tsx
│   │   ├── routes.tsx
│   │   ├── components/
│   │   ├── pages/
│   │   └── context/
│   ├── lib/
│   │   ├── api.ts
│   │   ├── session.ts
│   │   ├── notificationSocket.ts
│   │   ├── apiEnvelope.ts
│   │   └── httpError.ts
│   └── styles/
└── package.json
```

## 3) Yeu cau truoc khi chay

- Node.js LTS (khuyen nghi ban moi)
- npm
- Backend phai chay duoc tai `http://localhost:3000`

Quan trong:

- Frontend dev server o port `5173`
- Frontend proxy request `/api` va `/socket.io` sang backend `3000`
- Neu backend khong chay, frontend van mo duoc UI nhung cac tinh nang du lieu se loi

## 4) Cai dat va khoi dong nhanh

## 4.1 Cai dat dependencies

Tai root monorepo:

```bash
npm install
```

Neu can cai rieng frontend:

```bash
npm install --prefix frontend
```

### 4.2 Chay tung service rieng

Terminal 1 (backend):

```bash
npm run dev:backend
```

Terminal 2 (frontend):

```bash
npm run dev:frontend
```

### 4.3 Hoac chay cung luc backend + frontend

Tu root:

```bash
npm run dev
```

Script nay dung `concurrently` de chay 2 tien trinh song song.

## 5) Scripts can nho

### 5.1 Tai root (`package.json`)

- `npm run dev`: chay dong thoi backend + frontend
- `npm run dev:backend`: chay backend
- `npm run dev:frontend` hoac `npm run frontend:dev`: chay frontend
- `npm run db:migrate`: migrate DB (chay qua backend)
- `npm run db:seed`: seed du lieu demo (chay qua backend)

### 5.2 Tai frontend (`frontend/package.json`)

- `npm run dev`: chay vite dev server
- `npm run build`: build production

## 6) Mo ta luong chay cua web (quan trong nhat)

Phan nay mo ta theo dung flow thuc te khi app chay.

### 6.1 Luong khoi tao app

1. Browser tai `index.html`
2. `src/main.tsx` mount React app vao `#root`
3. `src/app/App.tsx` render `RouterProvider`
4. Router trong `src/app/routes.tsx` quyet dinh page hien thi theo URL

### 6.2 Luong dieu huong va layout

- Route `/login` la trang dang nhap
- Route `/` su dung `Layout` va render cac page con ben trong
- `Layout`:
  - doc session trong `localStorage`
  - kiem tra het han session
  - kiem tra quyen truy cap theo `userRole`
  - neu khong hop le thi dieu huong ve `/login` hoac `/`
  - boc toan bo app bang `NotificationProvider` de bat su kien realtime

### 6.3 Luong dang nhap

Tai trang `Login`:

1. Nguoi dung chon mode:
   - staff (quan tri, giao vien, phu huynh, van phong...)
   - student (dang nhap bang `studentCode`)
2. Frontend goi `POST /api/v1/auth/login`
3. Neu thanh cong:
   - luu `isLoggedIn`, `userRole`, `userName`, `userEmail`, `userId`...
   - luu `accessToken`, `refreshToken` (neu co)
   - tinh va luu thoi diem het han token (`authExpiresAt`)
   - dieu huong vao dashboard phu hop
4. Neu backend khong san sang trong mot so tinh huong, co fallback demo account de test UI

### 6.4 Luong goi API

Tat ca request di qua `src/lib/api.ts` (axios instance):

- `baseURL` la `/api/v1/`
- Tu dong attach header `Authorization: Bearer <accessToken>` neu co token
- Tu dong unwrap response envelope dang:
  - `{ success: true, data: ... }` -> frontend nhan truc tiep `data`
- Chuan hoa thong diep loi (`message` / `error`)
- Xu ly token het han:
  1. Nhan `401`
  2. Neu co `refreshToken`, goi `POST /api/v1/auth/refresh`
  3. Neu refresh OK, cap nhat token va retry request cu
  4. Neu refresh that bai, clear session va ve `/login`

### 6.5 Luong session va dang xuat

Session key quan trong luu trong `localStorage`:

- `isLoggedIn`
- `userRole`, `userName`, `userEmail`, `userId`
- `studentCode`
- `accessToken`, `refreshToken`
- `authExpiresAt`

Dang xuat:

1. Frontend goi `POST /api/v1/auth/logout` (neu co `refreshToken` se gui kem)
2. Du backend thanh cong hay that bai, frontend van clear session local
3. Redirect ve `/login`

### 6.6 Luong realtime (Socket.IO)

Trong `NotificationProvider`:

1. Neu user da login va co `accessToken`, tao socket voi path `/socket.io`
2. Token gui qua `auth` handshake
3. Lang nghe su kien:
   - `notification:new`
   - `export:ready`
   - `export:failed`
   - `grade-appeal:new`
   - `grade-appeal:updated`
4. Cap nhat UI thong bao theo role, dac biet role `STUDENT`

## 7) Mo ta chuc nang giao dien theo module

### 7.1 Auth

- `/login`: dang nhap theo loai tai khoan
- Co validate loi va thong bao ro trang thai API

### 7.2 Dashboard va dieu huong

- `/`: tong quan he thong
- Sidebar menu hien thi theo role
- Header hien thi tieu de dong bo theo route

### 7.3 Quan ly du lieu hoc vu

- `/students`: danh sach va thao tac hoc sinh
- `/teachers`: danh sach va thao tac giao vien
- `/classes` va `/classes/:id`: quan ly lop va chi tiet lop
- `/subjects`: quan ly mon hoc
- `/schedule`: quan ly lich hoc
- `/grades`: quan ly diem

### 7.4 Nghiep vu bo sung

- `/attendance/scan`: diem danh
- `/leave-inbox`: xu ly don xin nghi
- `/parent` va `/parent/leave`: luong nghiep vu phu huynh
- `/grade-appeals`: phuc khao diem
- `/export-report`: xuat bao cao
- `/year-results`, `/ranking-combined`, `/semester-admin`: tong hop va quan tri hoc ky

### 7.5 Route public

- `/gv/:teacherCode`: thong tin giao vien cong khai

## 8) Danh sach route hien tai

Theo `src/app/routes.tsx`:

- `/login`
- `/gv/:teacherCode`
- `/`
- `/students`
- `/students/:id/card`
- `/teachers`
- `/teachers/:id/card`
- `/classes`
- `/classes/:id`
- `/subjects`
- `/schedule`
- `/grades`
- `/semester-admin`
- `/year-results`
- `/ranking-combined`
- `/attendance/scan`
- `/student/profile`
- `/parent`
- `/parent/leave`
- `/leave-inbox`
- `/parent-accounts`
- `/export-report`
- `/grade-appeals`

## 9) Cau hinh proxy va mang trong dev

Trong `vite.config.ts`:

- `/api` -> `http://localhost:3000`
- `/socket.io` -> `http://localhost:3000` (co `ws: true`)
- `/uploads` -> `http://localhost:3000`

Y nghia:

- Trinh duyet chi can goi duong dan tuong doi (`/api/...`)
- Tranh loi CORS trong local dev
- Co the mo app qua LAN IP do `server.host = true`

## 10) Build va deploy production

### 10.1 Build

```bash
npm run build --prefix frontend
```

Output: `frontend/dist`

### 10.2 Deploy can luu y

- Frontend la SPA, web server phai fallback ve `index.html` cho route khong phai file static
- Reverse proxy can route:
  - `/api` den backend API
  - `/socket.io` den backend socket
  - `/uploads` den backend static uploads
- Neu deploy duoi subpath, can can nhac cau hinh `base` trong Vite

## 11) Runbook su co (tham khao khi loi)

### 11.1 Backend khong len vi port 3000 bi chiem

Dau hieu:

- Backend bao `Port 3000 is already in use`

Xu ly tren Windows:

```powershell
netstat -ano | findstr :3000
taskkill /PID <pid> /F
```

Sau do chay lai backend.

### 11.2 Frontend len nhung khong co du lieu

Kiem tra:

1. Backend da chay chua?
2. Co dung port 3000 khong?
3. Browser tab Network co request `/api/...` bi fail khong?
4. Backend da migrate + seed chua (neu can du lieu mau)?

### 11.3 Dang nhap fail lien tuc

Kiem tra:

- Dung dung mode dang nhap (staff vs student)
- Student phai dung `studentCode`, khong dung email
- Da seed DB chua (`npm run db:seed`)?
- Xoa localStorage roi dang nhap lai neu token cu bi hong

### 11.4 Socket khong nhan su kien

Kiem tra:

- Da co `accessToken` trong localStorage chua?
- Backend co mo Socket.IO endpoint khong?
- Proxy `/socket.io` trong Vite co dung target khong?

## 12) Checklist cho nguoi moi vao du an

1. Clone repo
2. `npm install` tai root
3. Chuan bi backend env (`backend/.env`)
4. `npm run db:migrate`
5. `npm run db:seed`
6. Chay backend: `npm run dev:backend`
7. Chay frontend: `npm run dev:frontend`
8. Mo `http://localhost:5173`
9. Dang nhap tai khoan demo va kiem tra cac man hinh chinh

## 13) Checklist truoc khi merge code frontend

- Chay frontend khong loi startup
- Dang nhap/ dang xuat ok
- Route moi duoc bao ve role dung
- API moi di qua `api.ts` (khong hardcode URL full)
- Test lai luong 401 -> refresh token -> retry
- Neu dung socket event moi, co cleanup listener khi unmount
- UI responsive co ban o man hinh nho

## 14) Dinh huong mo rong tiep theo

- Bo sung test tu dong cho util va page quan trong
- Tach ro data layer cho tung module lon (students, classes, grades...)
- Chuan hoa schema loi API de thong diep nhat quan hon
- Bo sung tai lieu convention code frontend cho team

---

Neu ban muon, buoc tiep theo minh co the viet them:

- "Tai lieu thao tac cho tung vai tro" (admin, giao vien, hoc sinh, phu huynh)
- "So do sequence chi tiet" cho dang nhap, refresh token, notification realtime
- "Checklist release production" rieng cho frontend.
