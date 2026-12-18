# Jabil Tracker Auto-Sync Setup Guide

## Overview
This automates: **SharePoint file change → Excel → JSON → GitHub Pages → Your App auto-refreshes**

---

## Prerequisites
- SharePoint access (you have this)
- GitHub account (free)
- Azure subscription (free tier works) — for Functions, OR use GitHub Actions instead
- Power Automate license (included in most M365)

---

## Step 1: Create GitHub Repo for JSON Files

```bash
# Run in terminal (Git Bash / PowerShell)
gh repo create jabil-tracker-sync --public --description "Auto-synced JSON from SharePoint trackers"
cd jabil-tracker-sync
echo '{"section":"inbound","filename":"Inbound_Tracker.xlsx","updatedAt":"","rows":[]}' > inbound-sync.json
echo '{"section":"hotboard","filename":"Hotboard_Tracker.xlsx","updatedAt":"","rows":[]}' > hotboard-sync.json
echo '{"section":"outbound","filename":"Outbound_Tracker.xlsx","updatedAt":"","rows":[]}' > outbound-sync.json
git add . && git commit -m "Initial sync files" && git push
```

**Enable GitHub Pages:**
1. Go to repo → Settings → Pages
2. Source: "Deploy from branch" → `main` → `/ (root)` → Save
3. Your URLs will be:
   - `https://YOUR-USERNAME.github.io/jabil-tracker-sync/inbound-sync.json`
   - `https://YOUR-USERNAME.github.io/jabil-tracker-sync/hotboard-sync.json`
   - `https://YOUR-USERNAME.github.io/jabil-tracker-sync/outbound-sync.json`

---

## Step 2: Deploy Azure Functions (Conversion API)

### Option A: Azure Portal (GUI)
1. Create **Function App** (Consumption plan, Node.js 20)
2. Deployment Center → Local Git / VS Code / GitHub Actions
3. Deploy the `power-automate/azure-functions` folder

### Option B: Azure CLI (one-time setup)
```bash
cd power-automate/azure-functions
npm install

# Login & create resources
az login
az group create --name jabil-tracker-rg --location eastus
az storage account create --name jabiltrackerstorage --resource-group jabil-tracker-rg --sku Standard_LRS
az functionapp create --resource-group jabil-tracker-rg --consumption-plan-location eastus \
  --runtime node --runtime-version 20 --functions-version 4 \
  --name jabil-tracker-converters --storage-account jabiltrackerstorage

# Deploy
func azure functionapp publish jabil-tracker-converters
```

### Option C: Skip Azure - Use GitHub Actions Instead
See "Alternative: GitHub Actions" below.

**Your Function URLs will be:**
- `https://jabil-tracker-converters.azurewebsites.net/api/convert-inbound`
- `https://jabil-tracker-converters.azurewebsites.net/api/convert-hotboard`
- `https://jabil-tracker-converters.azurewebsites.net/api/convert-outbound`

Get **Function Keys** from Azure Portal → Function App → Functions → Get Function Key (copy `default` key)

---

## Step 3: Create Power Automate Flow

### 3.1 Import the Template
1. Go to https://make.powerautomate.com
2. **Import** → Upload `jabil-tracker-sync-flow.json`
3. During import, create/update connections:
   - **SharePoint** → your tenant
   - **GitHub** → your account (needs `repo` scope)

### 3.2 Configure Parameters
After import, open the flow → **Edit** → Update these parameters:
| Parameter | Value |
|-----------|-------|
| `sharepointSiteUrl` | `https://yourtenant.sharepoint.com/sites/YourSiteName` |
| `sharepointLibrary` | `Documents` (or your library name) |
| `githubRepo` | `your-github-username/jabil-tracker-sync` |
| `githubBranch` | `main` |
| `githubToken` | *(auto from GitHub connection)* |

### 3.3 Update Function URLs
In each **Convert_*_To_JSON** HTTP action:
- Replace `https://your-function-app.azurewebsites.net/api/...` with your actual Function URLs
- Add header: `x-functions-key: YOUR_FUNCTION_KEY`

### 3.4 Save & Test
1. **Save** the flow
2. **Test** → "Manually" → Modify one tracker file in SharePoint → check GitHub repo for updated JSON

---

## Step 4: Update Your App Fetch URLs

Edit `src/App.jsx` — change the fetch URLs in the `loadSyncData` useEffect:

```javascript
// Line ~43: Inbound
const inboundRes = await fetch('https://YOUR-USERNAME.github.io/jabil-tracker-sync/inbound-sync.json');

// Line ~56: Outbound  
const outboundRes = await fetch('https://YOUR-USERNAME.github.io/jabil-tracker-sync/outbound-sync.json');
```

Edit `src/sections/Hotboard.jsx` — change the auto-refresh fetch (line ~52):

```javascript
const res = await fetch('https://YOUR-USERNAME.github.io/jabil-tracker-sync/hotboard-sync.json');
```

Also update the manual reload (line ~144):
```javascript
const res = await fetch('https://YOUR-USERNAME.github.io/jabil-tracker-sync/hotboard-sync.json');
```

---

## Step 5: Verify End-to-End

1. **Edit** a tracker file in SharePoint (add a test row)
2. Wait 5 min (flow trigger) + 1-2 min (GitHub Pages deploy)
3. Open your app → check the section → new row appears
4. Check browser console for `[JABIL] Loaded inbound sync: XXX rows`

---

## Alternative: GitHub Actions (No Azure Functions)

If you prefer **no Azure**, use GitHub Actions to convert Excel → JSON:

### 1. Add workflow file
Create `.github/workflows/sync-trackers.yml` in your `jabil-tracker-sync` repo:

```yaml
name: Sync Trackers from SharePoint
on:
  schedule:
    - cron: '*/10 * * * *'  # Every 10 minutes
  workflow_dispatch:

jobs:
  sync:
    runs-on: ubuntu-latest
    permissions:
      contents: write
    steps:
      - uses: actions/checkout@v4
      
      - name: Download Inbound from SharePoint
        run: |
          curl -H "Authorization: Bearer ${{ secrets.SHAREPOINT_TOKEN }}" \
            "https://yourtenant.sharepoint.com/sites/YourSite/_api/web/GetFileByServerRelativeUrl('/sites/YourSite/Documents/Inbound_Tracker.xlsx')/\$value" \
            -o inbound.xlsx
      
      - name: Convert Inbound
        run: |
          node convert-inbound.js inbound.xlsx inbound-sync.json
          
      - name: Download Hotboard
        run: |
          curl -H "Authorization: Bearer ${{ secrets.SHAREPOINT_TOKEN }}" \
            "https://yourtenant.sharepoint.com/sites/YourSite/_api/web/GetFileByServerRelativeUrl('/sites/YourSite/Documents/Hotboard_Tracker.xlsx')/\$value" \
            -o hotboard.xlsx
      
      - name: Convert Hotboard
        run: |
          node convert-hotboard.js hotboard.xlsx hotboard-sync.json
          
      - name: Download Outbound
        run: |
          curl -H "Authorization: Bearer ${{ secrets.SHAREPOINT_TOKEN }}" \
            "https://yourtenant.sharepoint.com/sites/YourSite/_api/web/GetFileByServerRelativeUrl('/sites/YourSite/Documents/Outbound_Tracker.xlsx')/\$value" \
            -o outbound.xlsx
      
      - name: Convert Outbound
        run: |
          node convert-outbound.js outbound.xlsx outbound-sync.json
          
      - name: Commit & Push
        run: |
          git config user.name "GitHub Actions"
          git config user.email "actions@github.com"
          git add *-sync.json
          git diff --staged --quiet || git commit -m "Auto-sync $(date -u +'%Y-%m-%d %H:%M UTC')"
          git push
```

### 2. Add Secrets to GitHub Repo
Settings → Secrets → Actions → New repository secret:
- `SHAREPOINT_TOKEN` — Get via Azure AD app registration with `Sites.Read.All`
- Or use `SHAREPOINT_CLIENT_ID` + `SHAREPOINT_CLIENT_SECRET` + `SHAREPOINT_TENANT_ID`

### 3. Copy Converters to Repo
```bash
cp power-automate/convert-*.js jabil-tracker-sync/
cd jabil-tracker-sync && npm install xlsx
git add . && git commit -m "Add converters" && git push
```

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Flow doesn't trigger | Check SharePoint connection, ensure file name matches exactly |
| JSON not updating on GitHub Pages | Wait 2-3 min after commit; check Actions tab for deploy status |
| App shows old data | Hard refresh (Ctrl+Shift+R); check fetch URLs in App.jsx/Hotboard.jsx |
| Function returns 500 | Check Function logs in Azure Portal; verify xlsx package deployed |
| "Sheet not found" | Verify sheet names: "Inbound Tracker DEC", "DEC", "Outbound Tracker" |

---

## Security Notes

- **No credentials in browser** — all auth happens server-side (Power Automate / GitHub Actions)
- **GitHub Pages is public** — JSON files are readable by anyone with the URL
  - If sensitive: use Azure Blob with SAS tokens, or add auth to your app
- **Function keys** — treat like passwords; store in Power Automate securely
- **SharePoint token** — use least-privilege Azure AD app (Sites.Read.All only)

---

## Files Created

```
power-automate/
├── convert-inbound.js      # Excel → inbound-sync.json
├── convert-hotboard.js     # Excel → hotboard-sync.json
├── convert-outbound.js     # Excel → outbound-sync.json
├── jabil-tracker-sync-flow.json  # Power Automate template
├── SETUP.md                # This file
└── azure-functions/
    ├── package.json
    ├── index.js
    └── function.json
```

Run `npm install xlsx` in `power-automate/` to test converters locally:
```bash
node convert-inbound.js "C:/path/to/Inbound_Tracker.xlsx" test-inbound.json
node convert-hotboard.js "C:/path/to/Hotboard_Tracker.xlsx" test-hotboard.json
node convert-outbound.js "C:/path/to/Outbound_Tracker.xlsx" test-outbound.json
```