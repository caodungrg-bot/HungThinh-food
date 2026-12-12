# HUNG THINH FOOD

Website nông sản lấy từ chợ đầu mối Thủ Đức, có **bảng giá cập nhật mỗi ngày**, biểu đồ lịch sử giá và trang quản trị để nhập giá (gõ tay hoặc tải file Excel).

- Node.js + Express, giao diện dựng sẵn ở máy chủ (EJS) nên tốt cho SEO
- Cơ sở dữ liệu SQLite có sẵn trong Node (`node:sqlite`), **không cần MySQL, không có module native**
- Yêu cầu **Node.js 22.13 trở lên** (khuyên dùng Node 22 hoặc 24)

## Tính năng

| Trang | Đường dẫn | Mô tả |
|---|---|---|
| Trang chủ | `/` | Bảng giá sáng nay, mặt hàng tăng/giảm mạnh, danh mục, quy trình giao hàng |
| Bảng giá | `/bang-gia` | Đủ mặt hàng, tìm kiếm không dấu, lọc danh mục, sắp xếp, in, tải Excel |
| Mặt hàng | `/bang-gia/<ten>` | Giá sỉ, giá lẻ, biểu đồ 30/90 ngày, thấp nhất/cao nhất/trung bình |
| Giới thiệu, Liên hệ | `/gioi-thieu`, `/lien-he` | Form liên hệ (lưu vào trang quản trị), bản đồ, nút gọi/Zalo |
| API | `/api/prices`, `/api/products/<ten>/history` | Dữ liệu giá dạng JSON |
| Quản trị | `/admin` | Nhập giá theo ngày, nhập Excel, mặt hàng, khách liên hệ, thông tin cửa hàng, sao lưu |

Lần chạy đầu tiên, hệ thống tự tạo **dữ liệu mẫu**: 6 danh mục, 65 mặt hàng, lịch sử giá 90 ngày. Thông tin liên hệ (số `0900 000 000`, địa chỉ sạp) là giả định, sửa trong **/admin → Cửa hàng**.

## Chạy trên máy

```powershell
cd "D:\AI LAM VIEC\CODE\hung-thinh-food"
npm install
copy .env.example .env   # rồi mở .env sửa ADMIN_PASSWORD, SESSION_SECRET; đặt NODE_ENV=development khi chạy trên máy
npm run dev              # tự khởi động lại khi sửa code
```

Mở http://localhost:3000. Trang quản trị ở http://localhost:3000/admin (mật khẩu là `ADMIN_PASSWORD`, nếu chưa đặt thì mặc định là `admin123`, **chỉ dùng trên máy**).

Tạo lại dữ liệu mẫu (xóa toàn bộ giá và mặt hàng hiện có): `npm run seed`.

## Cập nhật giá hằng ngày

**Cách 1, gõ tay:** /admin → *Giá theo ngày*. Ô giá được điền sẵn giá phiên trước, chỉ cần sửa những mặt hàng thay đổi rồi bấm **Lưu**. Nhấn Enter hoặc phím mũi tên để nhảy dòng. Ô chênh hơn 30% so với phiên trước sẽ tô đỏ để kiểm tra lại. Xóa trắng giá sỉ nếu hôm nay không bán mặt hàng đó.

**Cách 2, Excel:** /admin → *Nhập Excel* → **Tải file mẫu** (đã có mã, tên và giá gần nhất). Sửa cột *Giá sỉ (đ)* và *Giá lẻ (đ)*, tải lên, xem trước rồi bấm **Lưu**.
- Cột bắt buộc: `Mã` (hoặc `Tên mặt hàng`) và `Giá sỉ`. Cột `Giá lẻ` không bắt buộc (không có thì giữ giá lẻ cũ).
- Nhận file `.xlsx` và `.csv` (dấu phân cách `,` `;` hoặc tab). Giá gõ `18000` hay `18.000` đều được.

Website luôn hiển thị **ngày gần nhất có giá**. Nếu hôm nay chưa nhập, bảng giá ghi rõ đang dùng giá phiên trước.

## Cấu trúc thư mục

```
server.js              Điểm khởi động (Hostinger: Entry file)
src/db.js              Cơ sở dữ liệu SQLite, truy vấn bảng giá
src/seed.js            Dữ liệu mẫu
src/excel.js           Đọc/xuất Excel, CSV
src/auth.js            Đăng nhập quản trị (cookie ký HMAC, chống CSRF, giới hạn đăng nhập sai)
src/routes/            public.js, admin.js, api.js
views/                 Giao diện EJS (views/admin cho trang quản trị)
public/                CSS, JS, ảnh
data/                  File cơ sở dữ liệu (không đưa lên GitHub)
```

## Biến môi trường

| Biến | Bắt buộc | Ý nghĩa |
|---|---|---|
| `ADMIN_PASSWORD` | Có | Mật khẩu vào /admin. Đặt mật khẩu dài, khó đoán |
| `SESSION_SECRET` | Có | Chuỗi ngẫu nhiên ≥ 32 ký tự để ký phiên đăng nhập. Tạo bằng: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `NODE_ENV` | Nên có | `production` khi chạy trên hosting |
| `DATA_DIR` | Nên có | Thư mục chứa file `hungthinh.db`. Mặc định `./data` |
| `SITE_URL` | Không | Tên miền, ví dụ `https://hungthinhfood.vn`, dùng cho sitemap |
| `PORT` | Không | Hostinger tự cấp, không cần đặt |

---

## Bước 1: Đưa code lên GitHub

1. Đăng nhập GitHub → **New repository** → tên `hung-thinh-food`, chọn **Private**, **không** tick "Add a README" → *Create repository*.
2. Trong PowerShell:

```powershell
cd "D:\AI LAM VIEC\CODE\hung-thinh-food"
git init
git add .
git commit -m "HUNG THINH FOOD: website bảng giá nông sản"
git branch -M main
git remote add origin https://github.com/<ten-tai-khoan>/hung-thinh-food.git
git push -u origin main
```

Lần đầu push, Git sẽ mở cửa sổ đăng nhập GitHub. File `.env`, `node_modules/` và `data/` đã được loại trừ trong `.gitignore`, nên mật khẩu và dữ liệu không bị đưa lên GitHub.

Các lần sửa sau: `git add .` → `git commit -m "mô tả"` → `git push`.

## Bước 2: Deploy lên Hostinger (gói Business / Cloud có Node.js Web App)

> Giao diện hPanel có thể đổi tên mục theo thời gian; các bước dưới đây theo luồng chung của tính năng Node.js Web App.

1. hPanel → **Websites** → **Add website** → chọn **Node.js Apps** (hoặc *Node.js Web App*).
2. Chọn **Import Git Repository** → kết nối tài khoản GitHub → chọn repo `hung-thinh-food`, nhánh `main`.
3. Cấu hình build:
   - **Framework**: Express (hoặc *Other*)
   - **Node version**: **22.x** hoặc **24.x** (không chọn 18/20 vì thiếu `node:sqlite`)
   - **Entry file**: `server.js`
   - **Install/Build command**: `npm install` (không cần build)
   - **Start command**: `npm start`
4. **Environment variables**: thêm `NODE_ENV=production`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `SITE_URL`, và **`DATA_DIR`** (xem mục dưới).
5. Bấm **Deploy**. Xong sẽ có tên miền tạm; gắn tên miền thật trong phần **Domains** của website, bật SSL (miễn phí).
6. Mở `https://<ten-mien>/admin`, đăng nhập, vào **Cửa hàng** sửa số điện thoại, Zalo, địa chỉ thật.

Từ đó, mỗi lần `git push` lên nhánh `main`, Hostinger sẽ deploy lại (nếu đã bật tự deploy; nếu không thì bấm *Redeploy* trong hPanel).

### Giữ an toàn dữ liệu giá (quan trọng)

Dữ liệu nằm trong file SQLite. Khi deploy lại, thư mục mã nguồn có thể bị làm mới, nên:

- Đặt `DATA_DIR` trỏ ra **ngoài thư mục mã nguồn**, ví dụ `/home/<uXXXXXXX>/hungthinh-data` (đường dẫn home xem trong hPanel → *File Manager* hoặc *SSH Access*). Nếu không chắc, đặt `DATA_DIR` như vậy rồi deploy lại thử: giá đã nhập vẫn còn là đúng.
- Sao lưu định kỳ: /admin → **Cửa hàng** → **Tải bản sao lưu (.db)**. Nên tải mỗi tuần và trước mỗi lần deploy.
- Khôi phục: tải file `.db` lên thư mục `DATA_DIR` qua File Manager, đặt tên `hungthinh.db`, rồi khởi động lại ứng dụng.

### Nếu dùng VPS thay vì Web App

```bash
# Ubuntu, đã cài Node 22+ (nvm hoặc NodeSource)
git clone https://github.com/<ten-tai-khoan>/hung-thinh-food.git && cd hung-thinh-food
npm ci --omit=dev
cp .env.example .env && nano .env        # điền mật khẩu, DATA_DIR=/var/lib/hungthinh
npm i -g pm2 && pm2 start server.js --name hungthinh && pm2 save && pm2 startup
```

Sau đó cấu hình Nginx proxy tới `http://127.0.0.1:3000` và cài SSL bằng Certbot.

## Tùy biến nhanh

- **Màu, phông chữ**: biến CSS ở đầu `public/css/site.css` (xanh bạt `#1D46A8`, vàng sọt `#F2C230`, xanh rau là giá giảm, đỏ ớt là giá tăng).
- **Mặt hàng tiêu biểu trên trang chủ**: mảng `featuredNames` trong `src/routes/public.js`.
- **Nội dung trang chủ, giới thiệu**: `views/home.ejs`, `views/about.ejs`.
- **Logo**: `views/partials/logo.ejs` và `public/img/favicon.svg`.

## Ghi chú kỹ thuật

- `npm audit` báo vài cảnh báo trong thư viện phụ của `exceljs` (archiver, unzipper, glob). Các lỗi này liên quan tới giải nén ra ổ đĩa hoặc mẫu đường dẫn; ở đây file Excel chỉ được đọc trong bộ nhớ và chỉ admin mới tải lên được, nên rủi ro thấp. Đừng chạy `npm audit fix --force` vì lệnh đó hạ `exceljs` về bản rất cũ.
- Node 22 có thể in cảnh báo `ExperimentalWarning: SQLite`. Cảnh báo này vô hại.
