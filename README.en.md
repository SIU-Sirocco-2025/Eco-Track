<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

<div align="center">

<img src="docs/media/ecotrack-v2.0.1-banner.png" alt="Eco-Track v2.0.1 Banner" width="100%" />

<h3>Air quality monitoring and 24-hour LSTM forecasting for Ho Chi Minh City (OpenAQ v3 · NGSI-LD), connected to Sirocco Core for PM2.5 source verification.</h3>

<p>
  <a href="README.md">Tiếng Việt</a> · <strong>English</strong>
</p>

<p>
  <a href="https://ecotrack.salgo.io.vn"><img src="https://img.shields.io/badge/Live_Demo-ecotrack.salgo.io.vn-146C43?style=flat-square" alt="Live Demo" /></a>
  <a href="https://github.com/SIU-Sirocco-2025/Eco-Track/releases/tag/v2.0.1"><img src="https://img.shields.io/badge/Release-v2.0.1-116D4A?style=flat-square" alt="Release v2.0.1" /></a>
  <a href="https://github.com/SIU-Sirocco-2026/sirocco-core/releases/tag/v0.2.4"><img src="https://img.shields.io/badge/Sirocco_Core-v0.2.4-0B556B?style=flat-square" alt="Sirocco Core v0.2.4" /></a>
  <a href="https://core.salgo.io.vn"><img src="https://img.shields.io/badge/Core_Landing-core.salgo.io.vn-0F766E?style=flat-square" alt="Sirocco Core Landing" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-1F6FEB?style=flat-square" alt="GPL-3.0" /></a>
  <a href="DATA_LICENSE.md"><img src="https://img.shields.io/badge/Open_Data-CC_BY_4.0-0E7490?style=flat-square" alt="CC BY 4.0" /></a>
</p>

</div>

---

**Eco-Track** collects, normalizes, and forecasts air quality metrics (US/CN AQI, PM2.5, PM1, weather parameters) across 16 areas in Ho Chi Minh City using Node.js, MongoDB, Leaflet/OpenStreetMap, and a Python PyTorch LSTM model.

Starting from [`v2.0.0`](https://github.com/SIU-Sirocco-2025/Eco-Track/releases/tag/v2.0.0), Eco-Track joins the **SIU Sirocco** DX-OS ecosystem as an independent brownfield application. It keeps its own Pug/Leaflet UI, MongoDB database, and GPL-3.0 license while calling [Sirocco Core](https://github.com/SIU-Sirocco-2026/sirocco-core) over HTTP/OIDC for SSO login, ClamAV snapshot quarantine, and the `review-v2` verification workflow.

## Live Demo

- Web portal & 24h LSTM forecast: [ecotrack.salgo.io.vn](https://ecotrack.salgo.io.vn)
- Interactive AQI map (OpenStreetMap / OpenTopoMap): [ecotrack.salgo.io.vn/aqi](https://ecotrack.salgo.io.vn/aqi)
- REST & NGSI-LD API Docs: [ecotrack.salgo.io.vn/api/docs](https://ecotrack.salgo.io.vn/api/docs)
- Sirocco Core SSO verification workspace: [ecotrack.salgo.io.vn/sirocco/review](https://ecotrack.salgo.io.vn/sirocco/review)

<details open>
<summary>Live AQI heatmap (OpenStreetMap), 24h LSTM forecast &amp; Sirocco Core verification UI</summary>

<div align="center">
  <img src="docs/media/ecotrack-v2.0.1-showcase.png" alt="Eco-Track v2.0.1 OpenStreetMap AQI map, 24h LSTM forecast, and Sirocco Core verification UI" width="100%" />
</div>

</details>

## Sirocco Core Integration

The adapter in [`integrations/sirocco/`](integrations/sirocco/README.md) demonstrates plugging an existing brownfield application into a shared headless DX-OS core without rewriting its database or UI:

<table>
  <tr>
    <td width="56%" valign="top">
      <ul>
        <li><strong>Source provenance enforcement:</strong> Collector records <code>sourceRecords</code> (<code>sensorId</code>, <code>mode</code>, <code>collectedAt</code>, <code>sourceEndpoint</code>). Records without provenance are rejected with <code>SOURCE_PROVENANCE_MISSING</code>.</li>
        <li><strong>Two-zone quarantine &amp; BPMN <code>review-v2</code>:</strong> Observation snapshots pass through SeaweedFS quarantine and ClamAV scan on Core before Flowable starts the <code>review-v2</code> verification process (including evidence supplement loops).</li>
        <li><strong>Scoped SSO:</strong> Reviewers sign in via Keycloak OIDC PKCE (S256) at <code>/sirocco/review</code> with isolated 5-minute sessions stored in <code>sirocco_review_sessions</code>.</li>
        <li><strong>Fault-tolerant outbox &amp; SHA-256 archives:</strong> The MongoDB outbox holds idempotent <code>operationId</code> entries with a 5-minute lease. If an HTTP response drops after Core commits, the worker reconciles from Core's journal and exports offline SHA-256 verifiable evidence bundles.</li>
      </ul>
    </td>
    <td width="44%" valign="top">
      <p><strong>Live Journal Reconciliation Demo</strong></p>
      <img src="docs/media/ecotrack-doi-soat.gif" alt="Eco-Track fault recovery reconciliation through Sirocco Core journal" width="100%" />
    </td>
  </tr>
</table>

## Architecture & APIs

<div align="center">
  <img src="docs/media/ecotrack-architecture.svg" alt="Eco-Track v2.0.1 system architecture and Sirocco Core v0.2.4 integration" width="100%" />
</div>

| Layer | Components | Role |
| --- | --- | --- |
| **Backend & Scheduler** | Node.js `22.16+`, Express 5, `node-cron` | Web UI, REST/NGSI-LD API, hourly OpenAQ v3 ingestion |
| **Frontend** | Pug, Bootstrap 5, Leaflet (OpenStreetMap/OpenTopoMap), Chart.js | Interactive AQI heatmap, 24h forecast charts, `/sirocco/review` |
| **Own Database** | MongoDB + Mongoose | 16-area time series, `HCMCAirHour`, `sirocco_outbox`, Mongo session store |
| **Forecasting** | Python `3.9+` (NumPy, Pandas, scikit-learn, PyTorch) | 72h window to 24h AQI LSTM forecast per district |
| **Core Integration** | `openid-client`, `jose`, Connector v2 (`scoped`) | OIDC PKCE, ClamAV quarantine upload, `review-v2` reconciliation |

Key endpoints:
- `GET /api/ngsi-ld/context` and `GET /context.jsonld`
- `GET /api/ngsi-ld/entities/:district` (`Accept: application/ld+json`)
- `GET /api/ngsi-ld/entities/:district/temporal?limit=24`
- `GET /api/prediction/forecast-24h/:district` and `GET /api/ngsi-ld/predictions/:district`
- `GET /sirocco/review` (OIDC PKCE login via Sirocco Core)

## Build & Run From Source

Requires **Node.js 22.16+**, **npm**, **MongoDB**, and **Python 3.9+** (optional for LSTM forecasting).

```bash
git clone https://github.com/SIU-Sirocco-2025/Eco-Track.git
cd Eco-Track
npm ci --ignore-scripts
```

Create `.env` with `PORT=3000`, `BASE_URL=http://localhost:3000`, `MONGODB_URL`, and a strong `SESSION_SECRET`. Then initialize and start:

```bash
node scripts/create-admin.js
node scripts/seed-72h-data.js
npm run start:web
```

Run unit tests:

```bash
node --test test/*.test.js
```

## Documentation & Licenses

- Code license: [GNU GPL-3.0-or-later](LICENSE)
- Open data license: [CC BY 4.0](DATA_LICENSE.md) · [REUSE.toml](REUSE.toml)
- Third-party notices & dependencies: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) · [DEPENDENCIES_LICENSES.md](DEPENDENCIES_LICENSES.md)
- Ecosystem overview: [Sirocco Core (`core.salgo.io.vn`)](https://core.salgo.io.vn) · [Sirocco SchoolOps (`schoolops.salgo.io.vn`)](https://schoolops.salgo.io.vn)
- Integration docs: [integrations/sirocco/README.md](integrations/sirocco/README.md) · [REVIEW-V2.md](integrations/sirocco/REVIEW-V2.md) · [DECISION-ARCHIVE.md](integrations/sirocco/DECISION-ARCHIVE.md)
- Governance: [CHANGELOG.md](CHANGELOG.md) · [ROADMAP.md](ROADMAP.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) · [CITATION.cff](CITATION.cff)
