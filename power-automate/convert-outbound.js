/**
 * Outbound Tracker Excel → outbound-sync.json
 * Usage: node convert-outbound.js <input.xlsx> <output.json>
 * Expected sheet: "Outbound Tracker" or first sheet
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

function normaliseStatus(v) {
  const s = clean(v).toUpperCase();
  if (s === 'CLOSED' || s === 'CLOSE' || s === 'COMPLETED' || s === 'DONE') return 'CLOSED';
  if (s === 'OPEN' || s === 'PENDING' || s === 'PENDING SORTING' || s === 'IN PROGRESS') return 'OPEN';
  return s || 'OPEN';
}

function normaliseCritical(v) {
  const s = clean(v).toUpperCase();
  if (s === 'CRITICAL' || s === 'CRITICAL SPQ' || s === 'DNL' || s === 'URGENT') return 'CRITICAL';
  return s || '—';
}

const ALIASES = {
  'OUTSTANDING DAYS': 'outstandingDays',
  'SUPPLIER': 'supplier',
  'CUSTOMER': 'customer',
  'SHIPMENT ID': 'shipmentId',
  'SHIPMENTID': 'shipmentId',
  'WAYBILL': 'waybill',
  'TRACKING NO': 'trackingNo',
  'TRACKINGNO': 'trackingNo',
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
  'CONTAINER NO.': 'containerNo',
  'CONTAINERNO': 'containerNo',
  'VALUE (RM)': 'valueRm',
  'VALUE_RM': 'valueRm',
  'ETA': 'eta',
  'SHIP DATE': 'shipDate',
  'SHIPDATE': 'shipDate',
  'ARRIVAL DATE': 'arrivalDate',
  'ARRIVALDATE': 'arrivalDate',
  'ARRIVAL TIME': 'arrivalTime',
  'ARRIVALTIME': 'arrivalTime',
  'RECEIVED DATE': 'receivedDate',
  'RECEIVEDDATE': 'receivedDate',
  'CLOSING DATE': 'closingDate',
  'CLOSINGDATE': 'closingDate',
  'CLOSING TIME': 'closingTime',
  'CLOSINGTIME': 'closingTime',
  'CLOSED DATE': 'closedDate',
  'REMARK': 'remark',
  'STATUS': 'status',
  'OSD BY': 'osdBy',
  'OSBY': 'osdBy',
  'ADDITIONAL REMARKS': 'additionalRemarks',
  'BILLING REMARKS': 'billingRemarks',
  'DTS HOURS': 'dtsHours',
  'CRITICAL': 'critical',
};

function normKey(k) {
  return String(k || '').trim().toUpperCase().replace(/\s+/g, ' ').replace(/\//g, ' / ');
}

function parseOutbound(filePathOrBuffer, sheetName = 'Outbound Tracker') {
  const wb = XLSX.read(filePathOrBuffer, { type: 'buffer', cellDates: true });

  // Try common sheet names
  let ws = wb.Sheets[sheetName];
  if (!ws) ws = wb.Sheets['Outbound'];
  if (!ws) ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) throw new Error(`No suitable sheet found. Sheets: ${wb.SheetNames.join(', ')}`);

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
    const out = {};
    Object.entries(row).forEach(([k, v]) => {
      const nk = normKey(k);
      const canon = ALIASES[nk] || ALIASES[nk.replace(/\s*\/\s*/g, ' / ')] || ALIASES[nk.replace(/\s/g, '_')];
      if (canon) out[canon] = v !== undefined ? v : '';
    });

    out.section = 'outbound';
    out.id = 'outbound|' + clean(out.shipmentId || out.trackingNo || Math.random().toString(36).slice(2));
    out.statusOut = normaliseStatus(out.status);
    out.critical = normaliseCritical(out.critical);
    out.valueRmNum = num(out.valueRm);
    out.qtyNum = num(out.qty);
    out.totalPltsNum = num(out.totalPlts);
    out.totalCtgsNum = num(out.totalCtgs);
    out.spqNum = num(out.spq);
    out.outstandingDaysNum = num(out.outstandingDays);
    out.dtsHoursNum = num(out.dtsHours);
    out.createdAt = Date.now();
    return out;
  });

  return {
    section: 'outbound',
    filename: 'Outbound_Tracker.xlsx',
    updatedAt: new Date().toISOString(),
    rows: parsed
  };
}

// CLI usage
if (require.main === module) {
  const [,, input, output] = process.argv;
  if (!input || !output) {
    console.error('Usage: node convert-outbound.js <input.xlsx> <output.json>');
    process.exit(1);
  }
  const result = parseOutbound(input);
  const fs = require('fs');
  fs.writeFileSync(output, JSON.stringify(result, null, 2));
  console.log(`✅ Written ${result.rows.length} rows to ${output}`);
}

module.exports = { parseOutbound };