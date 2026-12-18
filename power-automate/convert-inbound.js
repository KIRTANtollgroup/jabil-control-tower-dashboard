/**
 * Inbound Tracker Excel → inbound-sync.json
 * Usage: node convert-inbound.js <input.xlsx> <output.json>
 * Or in Power Automate: inline code action with Excel file content (base64)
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
  if (s === 'OPEN' || s === 'PENDING SORTING') return s === 'OPEN' ? 'OPEN' : 'PENDING SORTING';
  if (s === 'CLOSED' || s === 'CLOSE') return 'CLOSED';
  return s || 'OPEN';
}

function normaliseCritical(v) {
  const s = clean(v).toUpperCase();
  if (s === 'CRITICAL' || s === 'CRITICAL SPQ' || s === 'DNL') return 'CRITICAL';
  return s || '—';
}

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
  'FCL_LCL': 'fclLcl',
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
  'CUSTOMS_FZ_DECLARATION_NO': 'customsNo',
  'VALUE (RM)': 'valueRm',
  'VALUE_RM': 'valueRm',
  'ETA': 'eta',
  'ARRIVAL DATE': 'arrivalDate',
  'ARRIVALDATE': 'arrivalDate',
  'ARRIVAL TIME': 'arrivalTime',
  'ARRIVALTIME': 'arrivalTime',
  'ARRIVAL DATETIME': 'arrivalDateTime',
  'RECEIVED DATE': 'receivedDate',
  'RECEIVEDDATE': 'receivedDate',
  'CLOSING DATE': 'closingDate',
  'CLOSINGDATE': 'closingDate',
  'CLOSING TIME': 'closingTime',
  'CLOSINGTIME': 'closingTime',
  'CLOSING DATETIME': 'closingDateTime',
  'CLOSED DATE': 'closedDate',
  'REMARK': 'remark',
  'STATUS': 'status',
  'OSD BY': 'osdBy',
  'OSBY': 'osdBy',
  'ADDITIONAL REMARKS': 'additionalRemarks',
  'BILLING REMARKS': 'billingRemarks',
  'DTS HOURS': 'dtsHours',
};

function normKey(k) {
  return String(k || '').trim().toUpperCase().replace(/\s+/g, ' ').replace(/\//g, ' / ');
}

function parseInbound(filePathOrBuffer, sheetName = 'Inbound Tracker DEC') {
  const wb = XLSX.read(filePathOrBuffer, { type: 'buffer', cellDates: true });
  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error(`Sheet "${sheetName}" not found. Sheets: ${wb.SheetNames.join(', ')}`);

  const raw = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });

  // Find header row (first row with >= 3 non-empty cells)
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

    out.section = 'inbound';
    out.id = 'inbound|' + clean(out.shipmentId || Math.random().toString(36).slice(2));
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
    section: 'inbound',
    filename: 'Inbound_Tracker.xlsx',
    updatedAt: new Date().toISOString(),
    rows: parsed
  };
}

// CLI usage
if (require.main === module) {
  const [,, input, output] = process.argv;
  if (!input || !output) {
    console.error('Usage: node convert-inbound.js <input.xlsx> <output.json>');
    process.exit(1);
  }
  const result = parseInbound(input);
  const fs = require('fs');
  fs.writeFileSync(output, JSON.stringify(result, null, 2));
  console.log(`✅ Written ${result.rows.length} rows to ${output}`);
}

module.exports = { parseInbound };