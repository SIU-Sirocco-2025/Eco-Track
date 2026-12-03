<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

# THIRD-PARTY NOTICES

Mã nguồn gốc của **Eco-Track** được phát hành theo giấy phép **GNU General Public License v3.0 hoặc mới hơn (`GPL-3.0-or-later`)** tại [LICENSE](LICENSE). Tập dữ liệu mở công bố đi kèm tuân theo [DATA_LICENSE.md](DATA_LICENSE.md) (`CC BY 4.0`).

Tài liệu này tổng hợp các phụ thuộc trực tiếp và dịch vụ bên thứ ba mà Eco-Track sử dụng (đối chiếu từ [`package.json`](package.json), [`package-lock.json`](package-lock.json) và [`requirements.txt`](requirements.txt)). Xem thêm mô tả chi tiết tại [DEPENDENCIES_LICENSES.md](DEPENDENCIES_LICENSES.md).

## 1. Phụ thuộc Node.js trực tiếp (`package.json` / `package-lock.json`)

| Gói | Phiên bản khóa | Giấy phép |
| --- | --- | --- |
| `@digitalbazaar/http-client` | `4.2.0` | BSD-3-Clause |
| `axios` | `1.21.1` | MIT |
| `cloudinary` | `2.8.0` | MIT |
| `connect-mongo` | `6.0.0` | MIT |
| `cookie-parser` | `1.4.7` | MIT |
| `dotenv` | `17.2.3` | BSD-2-Clause |
| `express` | `5.1.0` | MIT |
| `express-flash` | `0.0.2` | Không khai báo trường `license` trong `package.json` (MIT tại kho gốc `RGBboy/express-flash`) |
| `express-session` | `1.18.2` | MIT |
| `fs-extra` | `11.3.2` | MIT |
| `json2csv` | `6.0.0-alpha.2` | MIT |
| `jsonld` | `9.0.0` | BSD-3-Clause |
| `md5` | `2.3.0` | BSD-3-Clause |
| `method-override` | `3.0.0` | MIT |
| `moment` | `2.31.0` | MIT |
| `mongoose` | `8.24.9` | MIT |
| `mongoose-slug-updater` | `3.3.0` | MIT |
| `multer` | `2.0.2` | MIT |
| `node-cron` | `4.2.1` | ISC |
| `nodemailer` | `10.6.0` | MIT-0 |
| `openid-client` | `6.9.0` | MIT |
| `passport` | `0.7.0` | MIT |
| `passport-google-oauth20` | `2.0.0` | MIT |
| `path` | `0.12.7` | MIT |
| `pug` | `3.0.3` | MIT |
| `qs` | `6.17.1` | BSD-3-Clause |
| `tinymce` | `8.10.2` | GPL-2.0-or-later (`node_modules/tinymce/license.md`, tương thích `GPL-3.0-or-later`) |
| `concurrently` (dev) | `9.2.5` | MIT |
| `jose` (dev) | `6.2.17` | MIT |
| `nodemon` (dev) | `3.1.11` | MIT |

## 2. Phụ thuộc Python cho mô-đun dự báo LSTM (`requirements.txt`)

| Gói | Giấy phép |
| --- | --- |
| `torch` | BSD-3-Clause |
| `pandas` | BSD-3-Clause |
| `scikit-learn` | BSD-3-Clause |
| `numpy` | BSD-3-Clause |

## 3. Dịch vụ vận hành, thư viện CDN và nguồn dữ liệu mở

- **Sirocco Core** (`Apache-2.0`, kho riêng `SIU-Sirocco-2026/sirocco-core`): Eco-Track giao tiếp qua HTTP/OIDC độc lập, không nhúng mã nguồn hay thư viện đóng gói của Core vào kho này.
- **MongoDB Community Server**: Dịch vụ cơ sở dữ liệu chạy tách biệt ở hạ tầng (phân phối theo giấy phép SSPL — chưa phải giấy phép OSI; ứng dụng chỉ kết nối qua trình điều khiển `mongoose` giấy phép MIT).
- **Thư viện giao diện CDN**: Bootstrap (MIT), Bootstrap Icons (MIT), Leaflet (BSD-2-Clause), Chart.js (MIT), Font Awesome (CC BY 4.0 / MIT), Highlight.js (BSD-3-Clause), Google Fonts Inter (SIL OFL 1.1).
- **Dữ liệu và bản đồ nền**: OpenAQ API v3 (theo điều khoản nguồn mở OpenAQ) và OpenStreetMap / OpenTopoMap tiles (`ODbL 1.0`, ghi công `© OpenStreetMap contributors`).
