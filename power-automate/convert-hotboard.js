/**
 * Hotboard Tracker Excel (DEC sheet) → hotboard-sync.json
 * Usage: node convert-hotboard.js <input.xlsx> <output.json>
 */

const XLSX = require('xlsx');

function clean(v) {
  return v === undefined || v === null || String(v).trim() === '' ? '' : String(v).trim();
}

function num(v) {
  if (v === undefined || v === null || String(v).trim() === '') return 0;
  const n = Number(String(v).replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function normaliseHotboardStatus(v) {
  const s = clean(v).toUpperCase();
  if (s === 'OPEN' || s === 'PENDING' || s === 'PENDING SORTING') return 'OPEN';
  if (s === 'CLOSED' || s === 'CLOSE' || s === 'COMPLETED' || s === 'DONE') return 'CLOSED';
  return s || 'OPEN';
}

function classifyType(supplier) {
  const s = (supplier || '').toUpperCase();
  if (s.includes('IMAC') || s.includes('ONSEMI') || s.includes('MURATA') || s.includes('YAGEO')) {
    return 'IMAC';
  }
  return 'HOTBOARD';
}

function estimatePoValue(supplier, qty) {
  const s = (supplier || '').toUpperCase();
  let unitValue = 1.5; // default
  if (s.includes('IMAC') || s.includes('ONSEMI')) unitValue = 2.5;
  else if (s.includes('MURATA') || s.includes('YAGEO')) unitValue = 0.8;
  return Math.round((qty || 0) * unitValue);
}

function parseExcelDate(v) {
  if (v === undefined || v === null || v === '') return '';
  if (v instanceof Date) return v;
  // Excel serial number (days since 1900-01-01)
  if (typeof v === 'number' && v > 1000 && v < 60000) {
    const date = new Date(Math.round((v - 25569) * 86400 * 1000));
    return date;
  }
  // Try parsing as string
  const parsed = new Date(v);
  return isNaN(parsed.getTime()) ? '' : parsed;
}

function formatDateForJson(date) {
  if (!date || date === '') return '';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0]; // YYYY-MM-DD
}

function daysOpen(dateAdded, status, closedDate) {
  if (status === 'CLOSED' && closedDate) {
    const start = dateAdded instanceof Date ? dateAdded : new Date(dateAdded);
    const end = closedDate instanceof Date ? closedDate : new Date(closedDate);
    return Math.max(0, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
  }
  if (status === 'OPEN' && dateAdded) {
    const start = dateAdded instanceof Date ? dateAdded : new Date(dateAdded);
    return Math.max(0, Math.ceil((new Date() - start) / (1000 * 60 * 60 * 24)));
  }
  return 0;
}

function parseHotboard(filePathOrBuffer, sheetName = 'DEC') {
  const wb = XLSX.read(filePathOrBuffer, { type: 'buffer', cellDates: true });
  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error(`Sheet "${sheetName}" not found. Sheets: ${wb.SheetNames.join(', ')}`);

  const raw = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });

  // Find header row
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(12, raw.length); i++) {
    const row = raw[i] || [];
    const nonEmpty = row.filter((c) => c !== '' && c != null).length;
    if (nonEmpty >= 3) { headerRowIdx = i; break; }
  }

  const headers = (raw[headerRowIdx] || []).map(clean);
  const rows = raw.slice(headerRowIdx + 1)
    .filter((r) => r.some((c) => c !== '' && c != null))
    .map((r) => {
      const o = {};
      headers.forEach((h, i) => { o[h] = r[i] !== undefined ? r[i] : ''; });
      return o;
    });

  const parsed = rows.map(row => {
    // Map columns by header name (case-insensitive)
    const get = (key) => {
      const found = Object.keys(row).find(k => k.trim().toLowerCase() === key.toLowerCase());
      return found ? row[found] : '';
    };

    const dateAddedRaw = get('Date Added');
    const requesterName = get('Requester Name');
    const jpn = get('JPN');
    const supplier = get('Supplier');
    const mpn = get('MPN');
    const po = get('PO');
    const qtyRaw = get('Qty');
    const footprint = get('Footprint');
    const spqRaw = get('SPQ');
    const etaRaw = get('ETA dock Jabil');
    const forwarder = get('Forwarder');
    const reference = get('Reference');
    const invoiceRef = get('Invoice/Reference');
    const statusRaw = get('OPEN');
    const receivedDateRaw = get('Received date');
    const receivedTime = get('Time');
    const closedDateRaw = get('Closed date');
    const closingTime = get('Closing Time');
    const daysRaw = get('Days');
    const remarks = get('Remarks');

    const dateAdded = parseExcelDate(dateAddedRaw);
    const receivedDate = parseExcelDate(receivedDateRaw);
    const closedDate = parseExcelDate(closedDateRaw);
    const eta = parseExcelDate(etaRaw);

    const qtyNum = num(qtyRaw);
    const spqNum = num(spqRaw);
    const daysNum = num(daysRaw) || daysOpen(dateAdded, normaliseHotboardStatus(statusRaw), closedDate);

    const type = classifyType(supplier);
    const status = normaliseHotboardStatus(statusRaw);
    const poValueNum = estimatePoValue(supplier, qtyNum);

    // Unique ID
    const id = 'hotboard|' + clean(jpn || '') + '-' + clean(po || '') + '-' + Math.random().toString(36).slice(2, 6);

    return {
      id,
      section: 'hotboard',
      type,
      dateAdded: formatDateForJson(dateAdded),
      requesterName: clean(requesterName),
      jpn: clean(jpn),
      supplier: clean(supplier),
      mpn: clean(mpn),
      po: clean(po),
      qty: clean(qtyRaw),
      qtyNum,
      footprint: clean(footprint),
      spq: clean(spqRaw),
      spqNum,
      eta: formatDateForJson(eta),
      forwarder: clean(forwarder),
      reference: clean(reference),
      invoiceRef: clean(invoiceRef),
      status,
      receivedDate: formatDateForJson(receivedDate),
      receivedTime: clean(receivedTime),
      closedDate: formatDateForJson(closedDate),
      closingTime: clean(closingTime),
      days: daysNum,
      daysNum,
      remarks: clean(remarks),
      poValueNum,
      createdAt: Date.now()
    };
  });

  return {
    section: 'hotboard',
    filename: 'Hotboard_tracker.xlsx',
    updatedAt: new Date().toISOString(),
    rows: parsed
  };
}

// CLI usage
if (require.main === module) {
  const [,, input, output] = process.argv;
  if (!input || !output) {
    console.error('Usage: node convert-hotboard.js <input.xlsx> <output.json>');
    process.exit(1);
  }
  const result = parseHotboard(input);
  const fs = require('fs');
  fs.writeFileSync(output, JSON.stringify(result, null, 2));
  console.log(`✅ Written ${result.rows.length} rows to ${output}`);
}

module.exports = { parseHotboard };