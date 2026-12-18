import fs from 'fs';
import path from 'path';
import chokidar from 'chokidar';
import XLSX from 'xlsx';

const WATCH_FOLDER = path.resolve('./excel-data');
const OUT_DIR = path.resolve('./public/data'); // Place in public/ to make fetchable by Vite

console.log(`[JABIL] Watching for Excel tracker updates in: ${WATCH_FOLDER}`);

if (!fs.existsSync(WATCH_FOLDER)) {
  fs.mkdirSync(WATCH_FOLDER, { recursive: true });
}

if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

// Canonical Aliases matching excel.js
const ALIASES = {
  'OUTSTANDING DAYS': 'outstandingDays',
  'OUTSTANDINGDAYS': 'outstandingDays',
  'SUPPLIER': 'supplier',
  'AUTO SUPPLIER': 'autoSupplier',
  'TYPE': 'type',
  'SHIPMENT ID': 'shipmentId',
  'SHIPMENTID': 'shipmentId',
  'WAYBILL': 'waybill',
  'FCL/LCL': 'fclLcl',
  'PO NO.': 'poNo',
  'PONO': 'poNo',
  'INVOICE NO.': 'invoiceNo',
  'INVOICENO': 'invoiceNo',
  'QTY': 'qty',
  'SPQ': 'spq',
  'COO': 'coo',
  'TOTAL PLTS': 'totalPlts',
  'TOTALPLTS': 'totalPlts',
  'TOTAL CTNS': 'totalCtgs',
  'TOTALCTNS': 'totalCtgs',
  'PALLET TYPE': 'palletType',
  'VEHICLE NUMBER': 'vehicleNumber',
  'CUSTOMS / FZ DECLARATION NO.': 'customsNo',
  'VALUE (RM)': 'valueRm',
  'VALUE_RM': 'valueRm',
  'ETA': 'eta',
  'ARRIVAL DATE': 'arrivalDate',
  'ARRIVAL TIME': 'arrivalTime',
  'RECEIVED DATE': 'receivedDate',
  'CLOSING DATE': 'closingDate',
  'CLOSED DATE': 'closedDate',
  'REMARK': 'remark',
  'STATUS': 'status',
  'OSD BY': 'osdBy',
  'ADDITIONAL REMARKS': 'additionalRemarks',
  'CRITICAL SPQ / DNL CRITERIA': 'critical',
  'ORDER DATE': 'orderDate',
  'CIPL DATE': 'ciplDate',
  'EMS / CUSTOMER': 'customer',
  'DN NUMBER': 'dnNumber',
  'DN DESCRIPTION': 'dnDesc',
  'WAVE NAME': 'waveName',
  'ORDER LINE': 'orderLine',
  'SHIPMENT MODE': 'shipmentMode',
  'PLTS QTY': 'pltsQty',
  'CTN QTY': 'ctnQty',
  'FORWARDER': 'forwarder',
  'COLLECTION DATE': 'collectionDate',
  'GOODS COLLECTED': 'goodsCollected',
  'STAGED LOCATION': 'stagedLocation',
  'ORDER STATUS PGI': 'orderStatusPgi',
  'DECLARATION FORM (K2)': 'declarationK2',
  'REMARKS': 'outboundRemarks',
  'DOCUMENT': 'document',
};

const normKey = (k) => String(k || '').trim().toUpperCase().replace(/\s+/g, ' ');

function parseSheet(filePath) {
  const buf = fs.readFileSync(filePath);
  const wb = XLSX.read(buf, { type: 'buffer', cellDates: true });

  // Choose sheet: prefer 'Inbound Tracker DEC', then 'DEC' sheets, then 'in', then first
  let sheetName = wb.SheetNames.find(s => s === 'Inbound Tracker DEC') ||
                   wb.SheetNames.find(s => s.toUpperCase().includes('TRAC') && s.includes('INBOUND')) ||
                   wb.SheetNames.find(s => s.toUpperCase().includes('DEC')) ||
                   wb.SheetNames.find(s => s.toLowerCase() === 'in') ||
                   wb.SheetNames[0];
  console.log('[JABIL] Selected sheet:', sheetName);
  const ws = wb.Sheets[sheetName];
  if (!ws) return [];

  const raw = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
  if (!raw.length) return [];

  // Find header row (first row with >= 3 non-empty cells)
  let headerIdx = 0;
  for (let i = 0; i < Math.min(15, raw.length); i++) {
    const row = raw[i] || [];
    const count = row.filter(c => c !== undefined && c !== null && String(c).trim() !== '').length;
    if (count >= 3) {
      headerIdx = i;
      break;
    }
  }

  const headers = (raw[headerIdx] || []).map(h => String(h || '').trim());
  const rows = [];

  for (let r = headerIdx + 1; r < raw.length; r++) {
    const rawRow = raw[r] || [];
    const obj = {};
    headers.forEach((h, i) => {
      if (h) {
        const nk = normKey(h);
        const canon = ALIASES[nk] || nk;
        obj[canon] = rawRow[i] !== undefined ? rawRow[i] : '';
      }
    });

    const hasValue = Object.values(obj).some(v => v !== undefined && v !== null && String(v).trim() !== '');
    if (hasValue) {
      // Clean numeric types
      obj.qtyNum = Number(String(obj.qty || 0).replace(/[^0-9.]/g, '')) || 0;
      obj.spqNum = Number(String(obj.spq || 0).replace(/[^0-9.]/g, '')) || 0;
      obj.totalPltsNum = Number(String(obj.totalPlts || 0).replace(/[^0-9.]/g, '')) || 0;
      obj.totalCtgsNum = Number(String(obj.totalCtgs || 0).replace(/[^0-9.]/g, '')) || 0;
      obj.statusOut = String(obj.status || 'OPEN').toUpperCase();
      obj.critical = String(obj.critical || '—').toUpperCase();
      obj.id = `row|${r}`;
      rows.push(obj);
    }
  }

  return rows;
}

chokidar.watch(WATCH_FOLDER, { persistent: true, ignoreInitial: false }).on('all', (event, filePath) => {
  if (!filePath || (!filePath.endsWith('.xlsx') && !filePath.endsWith('.xls') && !filePath.endsWith('.csv'))) return;
  if (event !== 'add' && event !== 'change') return;

  console.log(`[JABIL] Detected ${event} in: ${path.basename(filePath)}`);

  try {
    const rows = parseSheet(filePath);
    const filename = path.basename(filePath).toLowerCase();
    const isOutbound = filename.includes('outbound') || filename.includes('dn') || filename.includes('out');
    const sectionKey = isOutbound ? 'outbound' : 'inbound';

    const payload = {
      section: sectionKey,
      filename: path.basename(filePath),
      updatedAt: new Date().toISOString(),
      rows
    };

    const outFile = path.join(OUT_DIR, `${sectionKey}-sync.json`);
    fs.writeFileSync(outFile, JSON.stringify(payload, null, 2));

    console.log(`[JABIL] Successfully parsed ${rows.length} rows from ${path.basename(filePath)} and saved to public/data/${sectionKey}-sync.json`);
  } catch (err) {
    console.error(`[JABIL] Error parsing file:`, err.message);
  }
});