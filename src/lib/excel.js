import XLSX from 'xlsx';

export const STORAGE_PREFIX = 'jct-v1';

/* ---------- value helpers ---------- */
export const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';
export const clean = (v) => (isBlank(v) ? '' : String(v).trim());
export const num = (v) => {
  if (isBlank(v)) return 0;
  const n = Number(String(v).replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};
export const round2 = (v) => Math.round(v * 100) / 100;

/* ---------- date parsing ---------- */
export const parseDate = (v) => {
  if (isBlank(v)) return null;
  if (v instanceof Date) return v;
  // Excel serial date number
  if (typeof v === 'number' && Number.isFinite(v)) {
    const excelEpoch = new Date(1899, 11, 30);
    return new Date(excelEpoch.getTime() + v * 86400000);
  }
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
export const fmtDate = (v) => {
  const d = parseDate(v);
  if (!d) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};
export const fmtTime = (v) => {
  const d = parseDate(v);
  if (!d) return '—';
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
};
export const fmtDateTime = (v) => {
  const d = parseDate(v);
  if (!d) return '—';
  return `${fmtDate(d)} ${fmtTime(d)}`;
};
export const daysDiff = (v) => {
  const d = parseDate(v);
  if (!d) return null;
  return Math.max(0, Math.round((Date.now() - d.getTime()) / 86400000));
};

/* ---------- SheetJS read ---------- */
export const readWorkbook = (arrayBuffer) =>
  XLSX.read(arrayBuffer, { type: 'array', cellDates: true, cellNF: true, cellText: false });

export const sheetToRows = (workbook, sheetName) => {
  const ws = workbook.Sheets[sheetName];
  if (!ws) return { headers: [], rows: [] };
  const raw = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
  if (!raw.length) return { headers: [], rows: [] };

  // Header detection: pick the row with the MOST non-empty cells in first 12 rows.
  // Real headers have many columns filled; banner/title rows have few.
  let headerRowIdx = 0;
  let maxNonEmpty = 0;
  const scanLimit = Math.min(12, raw.length);
  for (let i = 0; i < scanLimit; i++) {
    const row = raw[i] || [];
    const nonEmpty = row.filter((c) => !isBlank(c)).length;
    if (nonEmpty > maxNonEmpty) { maxNonEmpty = nonEmpty; headerRowIdx = i; }
  }
  // Fallback: if no row has ≥3 non-empty, default to row 0
  if (maxNonEmpty < 3) headerRowIdx = 0;

  const headers = (raw[headerRowIdx] || []).map(clean);
  const rows = [];
  for (let r = headerRowIdx + 1; r < raw.length; r++) {
    const row = raw[r] || [];
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = row[i] !== undefined ? row[i] : '';
    });
    // skip fully-blank rows
    const any = Object.values(obj).some((v) => !isBlank(v));
    if (any) rows.push(obj);
  }
  return { headers, rows };
};

export const readSheetFromFile = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = readWorkbook(e.target.result);
        const first = wb.SheetNames[0];
        const { headers, rows } = sheetToRows(wb, first);
        resolve({ sheet: first, headers, rows });
      } catch (err) { reject(err); }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsArrayBuffer(file);
  });

export const loadSheetFromUrl = async (url, preferredSheet) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`fetch ${url}: ${res.status}`);
  const buf = await res.arrayBuffer();
  const wb = readWorkbook(buf);
  const sheet = (preferredSheet && wb.SheetNames.includes(preferredSheet)) ? preferredSheet
    : wb.SheetNames.includes('in') ? 'in' : wb.SheetNames[0];
  const { headers, rows } = sheetToRows(wb, sheet);
  return { sheet, headers, rows };
};

/* ---------- canonicalisation ---------- */
const ALIASES = {
  // Inbound -> canonical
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
  // Outbound -> canonical
  'CRITICAL SPQ / DNL CRITERIA': 'critical',
  'CRITICALSPQDNLCRITERIA': 'critical',
  'ORDER DATE': 'orderDate',
  'ORDERDATE': 'orderDate',
  'CIPL DATE': 'ciplDate',
  'CIPLDATE': 'ciplDate',
  'EMS / CUSTOMER': 'customer',
  'EMS_CUSTOMER': 'customer',
  'DN NUMBER': 'dnNumber',
  'DNNUMBER': 'dnNumber',
  'DN DESCRIPTION': 'dnDesc',
  'DNDESCRIPTION': 'dnDesc',
  'WAVE NAME': 'waveName',
  'ORDER LINE': 'orderLine',
  'ORDERLINE': 'orderLine',
  'SHIPMENT MODE': 'shipmentMode',
  'SHIPMENTMODE': 'shipmentMode',
  'PLTS QTY': 'pltsQty',
  'PLTSQTY': 'pltsQty',
  'CTN QTY': 'ctnQty',
  'CTNQTY': 'ctnQty',
  'FORWARDER': 'forwarder',
  'COLLECTION DATE': 'collectionDate',
  'COLLECTIONDATE': 'collectionDate',
  'GOODS COLLECTED': 'goodsCollected',
  'GOODSCOLLECTED': 'goodsCollected',
  'STAGED LOCATION': 'stagedLocation',
  'STAGEDLOCATION': 'stagedLocation',
  'ORDER STATUS PGI': 'orderStatusPgi',
  'ORDERSTATUSPGI': 'orderStatusPgi',
  'DECLARATION FORM (K2)': 'declarationK2',
  'DECLARATIONFORM_K2': 'declarationK2',
  'REMARKS': 'outboundRemarks',
  'DOCUMENT': 'document',
};

const normKey = (k) => clean(k).toUpperCase().replace(/\s+/g, ' ').replace(/\//g, ' / ');

export const normaliseRow = (row, section) => {
  const out = {};
  Object.entries(row).forEach(([k, v]) => {
    const nk = normKey(k);
    const canon = ALIASES[nk] || ALIASES[nk.replace(/\s*\/\s*/g, ' / ')] || ALIASES[nk.replace(/\s/g, '_')];
    if (canon) out[canon] = v !== undefined ? v : '';
  });
  out.section = section;
  out.id = `${section}|${clean(out.shipmentId || out.dnNumber || Math.random().toString(36).slice(2))}`;
  out.statusOut = normaliseStatus(out.status, section);
  out.critical = normaliseCritical(out.critical, out.section);
  out.shipmentModeNorm = normaliseMode(out.shipmentMode);
  out.goodsCollectedNorm = normaliseYesNo(out.goodsCollected);
  out.orderStatusPgiNorm = normalisePgi(out.orderStatusPgi);
  out.valueRmNum = num(out.valueRm);
  out.qtyNum = num(out.qty);
  out.totalPltsNum = num(out.totalPlts);
  out.totalCtgsNum = num(out.totalCtgs);
  out.pltsQtyNum = num(out.pltsQty);
  out.ctnQtyNum = num(out.ctnQty);
  out.spqNum = num(out.spq);
  out.outstandingDaysNum = num(out.outstandingDays);
  out.dtsHoursNum = num(out.dtsHours);
  out.createdAt = Date.now();
  return out;
};

export const normaliseStatus = (v, section) => {
  const s = clean(v).toUpperCase();
  if (section === 'inbound') {
    if (s === 'OPEN' || s === 'PENDING SORTING') return s === 'OPEN' ? 'OPEN' : 'PENDING SORTING';
    if (s === 'CLOSED' || s === 'CLOSE') return 'CLOSED';
    return s || 'OPEN';
  }
  if (section === 'outbound') {
    if (s === 'CLOSED' || s === 'CLOSE') return 'CLOSED';
    return s || 'OPEN';
  }
  return s || '—';
};

export const normaliseCritical = (v, section) => {
  const s = clean(v).toUpperCase();
  if (s === 'CRITICAL' || s === 'CRITICAL SPQ' || s === 'DNL') return 'CRITICAL';
  return s || '—';
};

export const normaliseMode = (v) => {
  const s = clean(v).toUpperCase().replace(/\s+/g, '');
  if (s === 'LAND' || s === 'ROAD') return 'LAND';
  if (s === 'AIR') return 'AIR';
  if (s === 'SEA' || s === 'OCEAN' || s === 'OCEANFREIGHT') return 'SEA';
  return s || '—';
};

export const normaliseYesNo = (v) => {
  const s = clean(v).toUpperCase();
  if (['YES', 'Y', 'COLLECTED', 'TRUE', '1'].includes(s)) return 'Yes';
  if (['NO', 'N', 'PENDING', 'FALSE', '0', 'UNCOLLECTED'].includes(s)) return 'No';
  return s || '—';
};

export const normalisePgi = (v) => {
  const s = clean(v).toUpperCase();
  if (s === 'CLOSED' || s === 'CLOSE' || s === 'PGI' || s === 'DONE') return 'CLOSED';
  return s || 'Pending';
};

export const parseRows = (rows, section) => rows.map((r) => normaliseRow(r, section));

/* ---------- Hotboard parsing ---------- */
export const normaliseHotboardStatus = (v) => {
  const s = clean(v).toUpperCase();
  if (s === 'OPEN') return 'OPEN';
  if (s === 'CLOSED' || s === 'CLOSE') return 'CLOSED';
  return s || 'OPEN';
};

export const parseHotboardRows = (rows) => {
  return rows.map((r, i) => {
    const supplier = clean(r['Supplier']);
    const isIMAC = supplier && (supplier.includes('IMAC') || supplier.includes('Onsemi') || supplier.includes('MURATA') || supplier.includes('YAGEO'));

    const days = num(r['Days']);
    const qty = num(r['Qty']);
    const po = r['PO'];

    // Estimate PO value (qty * estimated unit cost based on supplier type)
    let unitCost = 1.5; // default
    if (supplier.includes('IMAC') || supplier.includes('Onsemi')) unitCost = 2.5;
    else if (supplier.includes('MURATA') || supplier.includes('YAGEO')) unitCost = 0.8;

    return {
      section: 'hotboard',
      id: `hotboard|${i}`,
      dateAdded: r['Date Added'],
      requesterName: clean(r['Requester Name']),
      jpn: clean(r['JPN']),
      supplier: supplier,
      mpn: clean(r['MPN']),
      po: po,
      qty: r['Qty'],
      qtyNum: qty,
      footprint: clean(r['Footprint']),
      spq: clean(r['SPQ']),
      eta: r['ETA dock Jabil'],
      forwarder: clean(r['Forwarder']),
      reference: clean(r['Reference -Tracking/Invoice (MANDATORY)']),
      invoiceRef: clean(r['Invoice / Reference']),
      status: normaliseHotboardStatus(r['OPEN']),
      receivedDate: r['Received date'],
      receivedTime: clean(r['Time (After 3pm counted Next day)']),
      closedDate: r['Closed date'],
      closingTime: clean(r['Closing Time']),
      daysNum: days,
      days: r['Days'],
      remarks: clean(r['Remarks']),
      type: isIMAC ? 'IMAC' : 'HOTBOARD',
      poValueNum: Math.round(qty * unitCost),
      createdAt: Date.now(),
    };
  });
};

/* ---------- persistence ---------- */
const KEY = (section) => `${STORAGE_PREFIX}:${section}`;
export const loadStore = (section, fallback) => {
  try {
    const raw = localStorage.getItem(KEY(section));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch { return fallback; }
};
export const saveStore = (section, rows) => {
  try { localStorage.setItem(KEY(section), JSON.stringify(rows)); } catch {}
};
export const clearStore = (section) => {
  try { localStorage.removeItem(KEY(section)); } catch {}
};
