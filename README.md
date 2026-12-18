# Jabil — Warehouse Operations Control Tower

Dark navy / cyan industrial control-tower web app for Jabil warehouse operations,
driven live by the two Excel trackers:

| Section | Source file | Sheet | Header row |
|---|---|---|---|
| Inbound | `2026 Dec- Jabil Inbound Shipment Tracker -DEC.xlsx` | `in` | row 3 (index 2) — auto-detected |
| Outbound | `JABIL_Outbound_Tracker_NOV  & DEC  2026_(Main Tracker Nov & Dec) (1).xlsx` | `in` | auto-detected in first 10 rows |

Tech: React + Vite + Tailwind CSS + Recharts + SheetJS (`xlsx`) + Lucide icons.
Parsing runs in the browser; data persists in `localStorage` so uploaded files
and VAS edits survive refreshes. Everything works offline after `npm install`.

## Setup

```powershell
cd C:\Users\User\jabil-control-tower
npm install
npm run dev        # http://localhost:5173
```

Production build:

```powershell
npm run build
npm run preview
```

## Loading the real Excel trackers (pick one way)

### Option A — Bundled default data (recommended, “live/default source”)

Copy the two trackers into `public\data\` with these exact names, then refresh:

```powershell
Copy-Item "C:\Users\User\Downloads\2026 Dec- Jabil Inbound Shipment Tracker -DEC.xlsx" .\public\data\inbound.xlsx
Copy-Item "C:\Users\User\Downloads\JABIL_Outbound_Tracker_NOV  & DEC  2026_.xlsx"      .\public\data\outbound.xlsx
npm run dev
```

On load the app fetches `/data/inbound.xlsx` and `/data/outbound.xlsx`, parses
sheet `in`, and uses them as the default dataset. (The Downloads copy of the
outbound file currently resolves to `JABIL_Outbound_Tracker_NOV  & DEC  2026_.xlsx`.)

### Option B — Upload in the app

Use **Settings → Data Sources → Upload** (or the sidebar upload buttons).
The parsed rows are saved to browser storage immediately, so reloads keep them.
Use **Reload bundled files** to re-read `public\data\`, or **Reset to demo data**
to clear back to the built-in sample dataset.

### Option C — Just run it

With no files and no uploads, the app seeds a realistic Nov–Dec 2026 demo
dataset matching the exact tracker schemas so every screen works out of the box.
A “Demo data” badge in Settings shows when you are *not* on live Excel data.

## Export

- Inbound / Outbound tables: **Export Excel / CSV** of the currently filtered rows.
- VAS: **Export Excel / CSV** includes L×W×H, weight, VAS activity + status per pallet record.
- Reports: full summary workbook (Inbound, Outbound, VAS, Alerts sheets) + Print.

## Notes on derived views

- **Put-away** is derived from Inbound: `OPEN` / `PENDING SORTING` rows form the
  backlog; ageing comes from `OUTSTANDING DAYS`; stage pipeline is
  Received → Sorting → MDU Prep → WMS Confirmed (closed).
- **VAS pallet volume**: per-pallet CBM = (Lcm × Wcm × Hcm) / 1,000,000 when
  dimensions are in cm (mm inputs are converted automatically). Total CBM =
  per-pallet CBM × pallet count; footprint m² = L×W / 10,000 (cm).
- Empty / `NaN` / whitespace cells are normalised to `—` and never crash the UI.
  Shipment mode is normalised to `LAND` / `AIR` / `SEA` (OCEAN → SEA).

## Project layout

```
public/data/            bundled tracker .xlsx files (git-ignored copies)
src/
  App.jsx               shell: header, sidebar, routing, data loading, filters
  lib/excel.js          SheetJS parsing, column mapping, normalisation, export
  lib/demo.js           built-in Nov–Dec 2026 demo dataset (exact schemas)
  lib/utils.js          formatting, KPI maths, alerts, persistence helpers
  components/ui.jsx     KPI cards, rings, badges, charts, tables, drawer
  sections/Overview.jsx Inbound.jsx Putaway.jsx Outbound.jsx Vas.jsx Reports.jsx Settings.jsx
```
