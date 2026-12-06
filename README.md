<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<div align="center">

<img src="docs/media/ecotrack-v2.0.1-banner.png" alt="Eco-Track v2.0.1 Banner" width="100%" />

<h3>Hệ thống theo dõi, dự báo chất lượng không khí TP.HCM 24h (OpenAQ v3 · LSTM · NGSI-LD) và tích hợp xác minh nguồn PM2.5 qua Sirocco Core.</h3>

<p>
  <strong>Tiếng Việt</strong> · <a href="README.en.md">English</a>
</p>

<p>
  <a href="https://ecotrack.salgo.io.vn"><img src="https://img.shields.io/badge/Live_Demo-ecotrack.salgo.io.vn-146C43?style=flat-square" alt="Live Demo" /></a>
  <a href="https://github.com/SIU-Sirocco-2025/Eco-Track/releases/tag/v2.0.1"><img src="https://img.shields.io/badge/Release-v2.0.1-116D4A?style=flat-square" alt="Release v2.0.1" /></a>
  <a href="https://github.com/SIU-Sirocco-2026/sirocco-core/releases/tag/v0.2.4"><img src="https://img.shields.io/badge/Sirocco_Core-v0.2.4-0B556B?style=flat-square" alt="Sirocco Core v0.2.4" /></a>
  <a href="https://core.salgo.io.vn"><img src="https://img.shields.io/badge/Core_Landing-core.salgo.io.vn-0F766E?style=flat-square" alt="Sirocco Core Landing" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-1F6FEB?style=flat-square" alt="GPL-3.0" /></a>
  <a href="DATA_LICENSE.md"><img src="https://img.shields.io/badge/Open_Data-CC_BY_4.0-0E7490?style=flat-square" alt="CC BY 4.0" /></a>
  <img src="https://img.shields.io/badge/Node.js-22.16%2B-3C873A?style=flat-square" alt="Node.js 22.16+" />
  <img src="https://img.shields.io/badge/API-REST_%26_NGSI--LD-334155?style=flat-square" alt="NGSI-LD" />
</p>

<p>
  <a href="https://ecotrack.salgo.io.vn">Bản thử trực tuyến</a> ·
  <a href="https://ecotrack.salgo.io.vn/aqi">Bản đồ AQI</a> ·
  <a href="https://ecotrack.salgo.io.vn/api/docs">API Docs</a> ·
  <a href="https://ecotrack.salgo.io.vn/sirocco/review">Xác minh Sirocco</a> ·
  <a href="https://core.salgo.io.vn">Giới thiệu Core</a> ·
  <a href="#tích-hợp-sirocco-core">Tích hợp Core</a> ·
  <a href="#cài-đặt-và-chạy-thử">Cài đặt</a>
</p>

</div>

---

**Eco-Track** thu thập, chuẩn hóa và dự báo chỉ số chất lượng không khí (AQI US/CN, PM2.5, PM1, thông số khí tượng) cho 16 khu vực tại TP. Hồ Chí Minh trên nền tảng Node.js, MongoDB và mô hình học sâu Python LSTM.

Từ phiên bản [`v2.0.0`](https://github.com/SIU-Sirocco-2025/Eco-Track/releases/tag/v2.0.0), Eco-Track tham gia hệ sinh thái **SIU Sirocco** với tư cách một ứng dụng độc lập: giữ nguyên toàn bộ giao diện Pug/Leaflet, MongoDB riêng và mô hình dự báo, đồng thời kết nối qua HTTP tới [Sirocco Core](https://github.com/SIU-Sirocco-2026/sirocco-core) để đăng nhập SSO OIDC, kiểm dịch snapshot số đo PM2.5 và điều phối quy trình xác minh `review-v2`.

<details open>
<summary>Giao diện bản đồ AQI, dự báo 24h và màn hình đối soát nguồn PM2.5</summary>

<div align="center">
  <img src="docs/media/ecotrack-v2.0.1-showcase.png" alt="Giao diện Eco-Track v2.0.1: Bản đồ AQI OpenStreetMap, Dự báo LSTM 24h và Xác minh nguồn qua Sirocco Core" width="100%" />
</div>

</details>

## Tích hợp Sirocco Core

Adapter tại [`integrations/sirocco/`](integrations/sirocco/README.md) chứng minh khả năng **cắm/rút ứng dụng có sẵn dữ liệu riêng** vào một tầng hạ tầng headless dùng chung:

<table>
  <tr>
    <td width="56%" valign="top">
      <p><strong>Luồng xác minh nguồn PM2.5 &amp; Phục hồi sau gián đoạn</strong></p>
      <ul>
        <li><strong>Dữ liệu có provenance:</strong> Collector lưu đầy đủ <code>sourceRecords</code> (<code>sensorId</code>, <code>mode</code> observed/replay/synthetic, <code>collectedAt</code>, <code>sourceEndpoint</code>). Hồ sơ thiếu provenance bị từ chối rõ ràng với mã <code>SOURCE_PROVENANCE_MISSING</code>.</li>
        <li><strong>Kiểm dịch &amp; Quy trình <code>review-v2</code>:</strong> Snapshot số đo đi qua vùng cách ly SeaweedFS và ClamAV của Core trước khi khởi chạy BPMN xác minh (có nhánh trả bổ sung chứng cứ).</li>
        <li><strong>SSO giới hạn phiên 5 phút:</strong> Người xác minh đăng nhập qua Keycloak OIDC PKCE S256 tại tuyến <code>/sirocco/review</code>, lưu phiên độc lập trong <code>sirocco_review_sessions</code>.</li>
        <li><strong>Outbox chịu lỗi &amp; Lưu trữ ngoại tuyến:</strong> Giữ <code>operationId</code> và lease 5 phút; nếu mất phản hồi sau khi Core đã ghi, worker tự đối soát journal và xuất gói chứng cứ kiểm băm SHA-256.</li>
      </ul>
      <p>
        Xem chi tiết: <a href="integrations/sirocco/README.md">Hướng dẫn kết nối Core</a> ·
        <a href="integrations/sirocco/REVIEW-V2.md">Quy trình Review v2</a> ·
        <a href="integrations/sirocco/DECISION-ARCHIVE.md">Lưu trữ &amp; Đối chiếu SHA-256</a>
      </p>
    </td>
    <td width="44%" valign="top">
      <p><strong>Ca đối soát thực tế trên journal Core</strong></p>
      <img src="docs/media/ecotrack-doi-soat.gif" alt="Eco-Track đối soát quyết định PM2.5 sau mất phản hồi qua Sirocco Core" width="100%" />
      <p>Gói kiểm chứng <a href="https://github.com/SIU-Sirocco-2026/sirocco-core/releases/download/v0.2.0/Sirocco-Core-EcoTrack-Ban-Nop.mp4">Video đối soát Core + EcoTrack (v0.2.0)</a> ghi nhận đầy đủ quá trình tiêm lỗi, khởi động lại và khôi phục đúng 1 quyết định duy nhất.</p>
    </td>
  </tr>
</table>

## Kiến trúc hệ thống

<div align="center">
  <img src="docs/media/ecotrack-architecture.svg" alt="Kiến trúc khối chức năng Eco-Track v2.0.1 và tích hợp Sirocco Core v0.2.4" width="100%" />
</div>

<details>
<summary>Xem mã nguồn sơ đồ Mermaid (có thể chỉnh sửa trực tiếp)</summary>

```mermaid
flowchart LR
    accTitle: Kiến trúc Eco-Track v2.0.1 và kết nối Sirocco Core
    accDescr: Collector thu thập OpenAQ v3 lưu vào MongoDB riêng. Web Express/Pug phục vụ bản đồ AQI, API NGSI-LD, dự báo Python LSTM 24h và giao diện xác minh OIDC kết nối Sirocco Core qua Outbox.
    openaq["OpenAQ API v3 / Replay"] -->|"Thu thập mỗi giờ"| cron["Collector & Sync Service"]
    cron -->|"Lưu + sourceRecords"| mongo[("MongoDB Eco-Track")]
    web["Eco-Track Web & API<br/>Express · Pug · Leaflet · NGSI-LD"] <-->|"Đọc AQI & Phiên SSO"| mongo
    web <-->|"72h input → 24h"| lstm["Python LSTM Predictor<br/>16 khu vực TP.HCM"]
    outbox["Sirocco Outbox & CLI<br/>Lease 5m · Retry · Archive SHA-256"] <-->|"sirocco_outbox"| mongo
    web -->|"OIDC PKCE /sirocco/review"| core["Sirocco Core Gateway<br/>Keycloak · Flowable · SeaweedFS · ClamAV"]
    outbox -->|"Connector v2 · journal"| core
```

</details>

| Lớp công nghệ | Thành phần chính | Vai trò |
| --- | --- | --- |
| **Backend & Scheduler** | Node.js `22.16+`, Express 5, `node-cron` | Phục vụ web, API REST/NGSI-LD, cron đồng bộ dữ liệu OpenAQ v3 |
| **Giao diện trực quan** | Pug, Bootstrap 5, Leaflet.js, Chart.js | Bản đồ nhiệt AQI TP.HCM, dashboard admin, giao diện xác minh `/sirocco/review` |
| **Cơ sở dữ liệu riêng** | MongoDB + Mongoose | Lưu chuỗi thời gian 16 khu vực, `HCMCAirHour`, `sirocco_outbox` và phiên SSO |
| **Học sâu dự báo** | Python `3.9+` (NumPy, Pandas, scikit-learn, PyTorch) | Dự báo AQI 24h từ cửa sổ 72 giờ lịch sử và thông số khí tượng |
| **Tích hợp Sirocco Core** | OpenID Connect (`openid-client`), `jose`, Connector v2 | Xác thực SSO, upload kiểm dịch ClamAV và đồng bộ quy trình `review-v2` |

## Tính năng và Dự báo LSTM 24h

- **Thu thập & Chuẩn hóa OpenAQ v3**: Cron tại [scripts/fetch-openaq-hours.js](scripts/fetch-openaq-hours.js) và [services/aqiSyncService.js](services/aqiSyncService.js) cập nhật các thông số `pm1`, `pm25`, `um003`, nhiệt độ, độ ẩm, áp suất và gió vào collection `hcmc_air_hours` cùng schema chuẩn theo 16 khu vực (`hcmc` + 15 quận/huyện TP.HCM).
- **Mô hình dự báo LSTM 24h**: [controllers/api/prediction.controller.js](controllers/api/prediction.controller.js) nạp 72 giờ gần nhất, chuẩn hóa theo `MinMaxScaler` và gọi [predict_from_json.py](predict_from_json.py) qua [helpers/pythonRunner.js](helpers/pythonRunner.js) sử dụng bộ trọng số theo quận trong [model_params/](model_params/).

<details>
<summary>Chi tiết kiến trúc mạng LSTM, Schema dữ liệu và kết quả đánh giá mẫu (90,9% trên 10 quận)</summary>

**Kiến trúc mô hình:** Input `72 timesteps × 10 features` → LSTM 1 (`50 units`) → Dropout `0.2` → LSTM 2 (`50 units`) → Dense Output (`24h`, activation tuyến tính), huấn luyện Adam (`lr=0.001`, MSE, early stopping `patience=10`). Chi tiết đánh giá xem tại [evaluation_results.csv](evaluation_results.csv).

| Khu vực | AQI thực tế TB | AQI dự báo TB | Độ lệch TB | Độ chính xác |
| --- | ---: | ---: | ---: | ---: |
| Bình Thạnh | 129.15 | 121.25 | 7.91 | 93.9% |
| District 1 | 107.42 | 119.21 | 11.78 | 89.0% |
| District 2 | 112.42 | 113.87 | 1.46 | 98.7% |
| District 3 | 104.64 | 100.31 | 4.32 | 95.9% |
| District 6 | 128.38 | 97.01 | 31.37 | 75.6% |
| District 7 | 97.17 | 118.79 | 21.62 | 77.7% |
| District 9 | 116.04 | 113.95 | 2.09 | 98.2% |
| Tân Phú | 126.54 | 122.18 | 4.35 | 96.6% |
| Thủ Đức | 118.41 | 128.35 | 9.94 | 91.6% |
| District 10 | 117.66 | 107.94 | 9.72 | 91.7% |

```javascript
{
  timestamp: Date,
  current: {
    pollution: { ts: Date, aqius: Number, aqicn: Number, mainus: String, maincn: String },
    weather:   { ts: Date, tp: Number, hu: Number, pr: Number, ws: Number, wd: Number }
  },
  location: { type: "Point", coordinates: [lng, lat] }
}
```

</details>

## API REST và NGSI-LD

Eco-Track cung cấp cả REST truyền thống lẫn chuẩn **NGSI-LD (ETSI GS CIM 009)** ánh xạ theo mô hình **FIWARE `AirQualityObserved`** và **SOSA/SSN**:

| Nhóm API | Endpoint tiêu biểu | Mô tả | Triển khai |
| --- | --- | --- | --- |
| **NGSI-LD Context** | `GET /api/ngsi-ld/context` | Định nghĩa JSON-LD context (cùng bản tĩnh [public/context.jsonld](public/context.jsonld)) | [aqiNgsiLd.controller.js](controllers/api/aqiNgsiLd.controller.js) |
| **NGSI-LD Entities** | `GET /api/ngsi-ld/entities/:district` | Truy vấn thực thể `urn:ngsi-ld:AirQualityObserved:<district>` | [ngsiLdConverter.js](helpers/ngsiLdConverter.js) |
| **NGSI-LD Temporal** | `GET /api/ngsi-ld/entities/:district/temporal` | Truy vấn chuỗi thời gian (`limit`, khoảng thời gian) | [aqiNgsiLd.controller.js](controllers/api/aqiNgsiLd.controller.js) |
| **Dự báo AQI 24h** | `GET /api/prediction/forecast-24h/:district` | REST & `POST /api/ngsi-ld/predictions/:district` (Collection JSON-LD) | [prediction.controller.js](controllers/api/prediction.controller.js) |
| **Sirocco Review SSO** | `GET /sirocco/review` · `/sirocco/review/callback` | Giao diện xác minh số đo PM2.5 đăng nhập Keycloak OIDC PKCE | [review-routes.js](integrations/sirocco/review-routes.js) |

```bash
curl -H "Accept: application/ld+json" \
  "http://localhost:3000/api/ngsi-ld/entities/district1/temporal?limit=24"
```

Bản thử trực tuyến đang chạy: [ecotrack.salgo.io.vn](https://ecotrack.salgo.io.vn) · [Bản đồ AQI](https://ecotrack.salgo.io.vn/aqi) · [API Docs](https://ecotrack.salgo.io.vn/api/docs) · [Xác minh nguồn qua Sirocco Core](https://ecotrack.salgo.io.vn/sirocco/review).

## Cài đặt và Chạy thử

**Yêu cầu hệ thống:** `Node.js 22.16.0+`, `npm`, **MongoDB** (local hoặc Atlas), và `Python 3.9+` (nếu bật dự đoán LSTM).

```bash
git clone https://github.com/SIU-Sirocco-2025/Eco-Track.git
cd Eco-Track
npm ci --ignore-scripts
```

Tạo tệp `.env` tối thiểu (giữ `MONGODB_URL` và `SESSION_SECRET` ngoài Git):

```env
PORT=3000
BASE_URL=http://localhost:3000
MONGODB_URL=mongodb://127.0.0.1:27017/ecotrack
SESSION_SECRET=<chuoi-bi-mat-ngau-nhien>
# Tùy chọn OpenAQ v3 / SMTP / Google OAuth / Sirocco Core theo integrations/sirocco/server.env.example
```

Khởi tạo dữ liệu thử và chạy máy chủ:

```bash
node scripts/create-admin.js          # Tạo tài khoản quản trị mẫu (cần đổi mật khẩu sau khi đăng nhập)
node scripts/seed-72h-data.js         # Seed dữ liệu AQI 72h nếu chưa có khóa OpenAQ
npm run start:web                     # Mở http://localhost:3000 và /api/docs
```

<details>
<summary>Hướng dẫn bổ sung: MongoDB Atlas, đồng bộ OpenAQ, Python LSTM, PM2 và kết nối Core</summary>

1. **MongoDB Atlas / Local**: Dùng URI `mongodb://localhost:27017/ecotrack` cho môi trường local hoặc cluster M0 tại `mongodb.com` (chú ý giới hạn IP khi triển khai thực tế).
2. **Thu thập & Đồng bộ OpenAQ v3**: Khi có `OPENAQ_API_KEY`, chạy `node scripts/fetch-openaq-hours.js` để nạp `HCMCAirHour`, `node scripts/sync-openaq-to-districts.js 168` để đồng bộ quận, hoặc `node scripts/check-latest-openaq.js` để kiểm tra 10 bản ghi mới nhất.
3. **Kiểm tra Python LSTM & NGSI-LD**: Chạy `node scripts/check-python-deps.js` và `node scripts/test-ngsi-ld.js`.
4. **Chạy với PM2**: Xem [PM2_GUIDE.md](PM2_GUIDE.md) và cấu hình [ecosystem.config.js](ecosystem.config.js).
5. **Kết nối Sirocco Core**: Xem chi tiết cấu hình `ecotrack.env`, `install-review`, `enqueue-review` và `drain` tại [integrations/sirocco/README.md](integrations/sirocco/README.md).

</details>

## Kiểm thử và Tự động hóa

| Bộ kiểm thử | Lệnh chạy | Phạm vi xác minh |
| --- | --- | --- |
| **Unit tích hợp &amp; vận hành** | `node --test test/*.test.js` | Cú pháp, provenance `sourceRecords`, state machine `review-v2`, từ chối `complete()` sai version, chữ ký OIDC, băm mật khẩu scrypt, gộp giờ OpenAQ UTC, OAuth Google và cấu hình bản đồ/múi giờ |
| **Liên kết Core thật (local synthetic)** | `node scripts/verify-sirocco-integration.js` | Gateway/Core thật, isolation hai client, lease/retry, kiểm dịch ClamAV và đối chiếu SHA-256 về MongoDB |
| **Kiểm chứng gói chứng cứ ngoại tuyến** | `node scripts/verify-sirocco-evidence.js` | Kiểm tra tính nhất quán lịch sử phiên bản và mã băm SHA-256 trên JSON xuất ngoại tuyến |
| **GitHub Actions CI** | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Tự động kiểm tra cú pháp và chạy toàn bộ `test/*.test.js` trên mỗi push/PR |

## Tài liệu và Giấy phép

| Nhóm | Tài liệu liên quan |
| --- | --- |
| **Tích hợp Sirocco Core** | [integrations/sirocco/README.md](integrations/sirocco/README.md) · [REVIEW-V2.md](integrations/sirocco/REVIEW-V2.md) · [DECISION-ARCHIVE.md](integrations/sirocco/DECISION-ARCHIVE.md) |
| **Vận hành & Phát hành** | [PM2_GUIDE.md](PM2_GUIDE.md) · [RELEASE_GUIDE.md](RELEASE_GUIDE.md) · [CHANGELOG.md](CHANGELOG.md) · [ROADMAP.md](ROADMAP.md) |
| **Cộng đồng & Bảo mật** | [CONTRIBUTING.md](CONTRIBUTING.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) · [SECURITY.md](SECURITY.md) · [Issues](https://github.com/SIU-Sirocco-2025/Eco-Track/issues) |
| **Giấy phép & Trích dẫn** | [LICENSE (GPL-3.0-or-later)](LICENSE) · [DATA_LICENSE.md (CC BY 4.0)](DATA_LICENSE.md) · [REUSE.toml](REUSE.toml) · [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) · [DEPENDENCIES_LICENSES.md](DEPENDENCIES_LICENSES.md) · [CITATION.cff](CITATION.cff) |
