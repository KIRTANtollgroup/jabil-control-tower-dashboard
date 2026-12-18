import {
  parseRows, normaliseRow, num, parseDate, fmtDate, fmtDateTime,
  clean, round2, normaliseStatus, normalisePgi,
} from './excel.js';

/* Canonical demo dataset matching both trackers' exact schemas.
   Used when no Excel file is bundled/uploaded. Marked "demo" so Settings can tell
   the operator live Excel data is not active. */
export const INBOUND_DEMO = [
  {
    section: 'inbound', outstandingDays: '14', supplier: 'ABC Electronics', autoSupplier: 'ABC',
    type: 'PRE-ALERT', shipmentId: 'INB-2026-001', waybill: 'WB-1001', fclLcl: 'FCL',
    poNo: 'PO-45037', invoiceNo: 'INV-9001', qty: '120', spq: '30', coo: 'MY',
    totalPlts: '12', totalCtgs: '144', palletType: 'ISO 1200x1000', vehicleNumber: 'JBL-01',
    customsNo: 'C-7741', valueRm: '48,600', eta: '2026-12-05', arrivalDate: '2026-12-03',
    arrivalTime: '09:15', receivedDate: '2026-12-03', closingDate: '', closingTime: '',
    remark: 'PENDING SORTING', status: 'OPEN', osdBy: 'R. Tan', additionalRemarks: 'PO not in WMS yet',
    billingRemarks: 'Prepaid', dtsHours: '72',
  },
  {
    section: 'inbound', outstandingDays: '22', supplier: 'Global Parts', autoSupplier: 'GP',
    type: 'URGENT', shipmentId: 'INB-2026-002', waybill: 'WB-1002', fclLcl: 'LCL',
    poNo: 'PO-45879', invoiceNo: 'INV-9002', qty: '80', spq: '20', coo: 'CN',
    totalPlts: '6', totalCtgs: '60', palletType: 'Euro 1200x800', vehicleNumber: 'JBL-02',
    customsNo: 'C-8102', valueRm: '31,200', eta: '2026-11-28', arrivalDate: '2026-11-25',
    arrivalTime: '14:30', receivedDate: '2026-11-25', closingDate: '', closingTime: '',
    remark: 'OPEN', status: 'OPEN', osdBy: 'S. Lim', additionalRemarks: 'SPQ mismatch',
    billingRemarks: 'Collect', dtsHours: '48',
  },
  {
    section: 'inbound', outstandingDays: '5', supplier: 'Omega Supply', autoSupplier: 'OS',
    type: 'PRE-ALERT', shipmentId: 'INB-2026-003', waybill: 'WB-1003', fclLcl: 'FEDEX',
    poNo: 'PO-46110', invoiceNo: 'INV-9003', qty: '200', spq: '50', coo: 'TH',
    totalPlts: '20', totalCtgs: '200', palletType: 'ISO 1200x1000', vehicleNumber: 'JBL-03',
    customsNo: 'C-8331', valueRm: '82,500', eta: '2026-12-10', arrivalDate: '', arrivalTime: '',
    receivedDate: '', closingDate: '', closingTime: '', remark: '', status: 'OPEN',
    osdBy: 'M. Ho', additionalRemarks: '', billingRemarks: '', dtsHours: '96',
  },
  {
    section: 'inbound', outstandingDays: '3', supplier: 'Delta Components', autoSupplier: 'DC',
    type: 'PRE-ALERT', shipmentId: 'INB-2026-004', waybill: 'WB-1004', fclLcl: 'DHL',
    poNo: 'PO-45001', invoiceNo: 'INV-9004', qty: '150', spq: '25', coo: 'SG',
    totalPlts: '15', totalCtgs: '150', palletType: 'Square 1100x1100', vehicleNumber: 'JBL-04',
    customsNo: 'C-8410', valueRm: '55,000', eta: '2026-12-08', arrivalDate: '2026-12-01',
    arrivalTime: '11:00', receivedDate: '2026-12-01', closingDate: '2026-12-02', closingTime: '16:45',
    remark: 'CLOSED', status: 'CLOSED', osdBy: 'R. Tan', additionalRemarks: '',
    billingRemarks: 'Prepaid', dtsHours: '24',
  },
  {
    section: 'inbound', outstandingDays: '31', supplier: 'ABC Electronics', autoSupplier: 'ABC',
    type: 'URGENT', shipmentId: 'INB-2026-005', waybill: 'WB-1005', fclLcl: 'TASCO',
    poNo: 'PO-44988', invoiceNo: 'INV-9005', qty: '60', spq: '15', coo: 'VN',
    totalPlts: '8', totalCtgs: '48', palletType: 'Euro 1200x800', vehicleNumber: 'JBL-05',
    customsNo: 'C-7502', valueRm: '24,000', eta: '2026-11-10', arrivalDate: '2026-11-08',
    arrivalTime: '16:00', receivedDate: '2026-11-08', closingDate: '', closingTime: '',
    remark: 'CRITICAL', status: 'OPEN', osdBy: 'S. Lim', additionalRemarks: 'Customs hold',
    billingRemarks: 'Collect', dtsHours: '120',
  },
  {
    section: 'inbound', outstandingDays: '9', supplier: 'TechSource', autoSupplier: 'TS',
    type: 'PRE-ALERT', shipmentId: 'INB-2026-006', waybill: 'WB-1006', fclLcl: 'LCL',
    poNo: 'PO-46022', invoiceNo: 'INV-9006', qty: '90', spq: '30', coo: 'MY',
    totalPlts: '9', totalCtgs: '108', palletType: 'ISO 1200x1000', vehicleNumber: 'JBL-06',
    customsNo: 'C-8671', valueRm: '27,900', eta: '2026-12-12', arrivalDate: '', arrivalTime: '',
    receivedDate: '', closingDate: '', closingTime: '', remark: '', status: 'OPEN',
    osdBy: 'M. Ho', additionalRemarks: '', billingRemarks: '', dtsHours: '48',
  },
];

export const OUTBOUND_DEMO = [
  {
    section: 'outbound', critical: 'CRITICAL', orderDate: '2026-11-25', ciplDate: '2026-12-01',
    customer: 'EMS Malaysia', dnNumber: 'DN-8001', dnDesc: 'WAVE 45 - Export', waveName: 'WAVE 45',
    orderLine: 'L01', shipmentMode: 'LAND', pltsQty: '8', ctnQty: '64', forwarder: 'Swift Logistics',
    collectionDate: '2026-12-02', goodsCollected: 'Yes', stagedLocation: 'SSTG01',
    orderStatusPgi: 'Pending', declarationK2: 'K2-101', outboundRemarks: 'Urgent dispatch', document: 'BOL-1001',
  },
  {
    section: 'outbound', critical: '—', orderDate: '2026-11-26', ciplDate: '2026-12-02',
    customer: 'Customer B', dnNumber: 'DN-8002', dnDesc: 'WAVE 46 - Domestic', waveName: 'WAVE 46',
    orderLine: 'L02', shipmentMode: 'AIR', pltsQty: '4', ctnQty: '32', forwarder: 'AirFreight Co',
    collectionDate: '2026-12-03', goodsCollected: 'No', stagedLocation: 'SSTG02',
    orderStatusPgi: 'CLOSED', declarationK2: 'K2-102', outboundRemarks: '', document: 'AWB-2002',
  },
  {
    section: 'outbound', critical: 'CRITICAL', orderDate: '2026-11-28', ciplDate: '2026-12-04',
    customer: 'EMS Thailand', dnNumber: 'DN-8003', dnDesc: 'WAVE 47 - SPQ', waveName: 'WAVE 47',
    orderLine: 'L01', shipmentMode: 'SEA', pltsQty: '12', ctnQty: '96', forwarder: 'Ocean Link',
    collectionDate: '', goodsCollected: 'No', stagedLocation: 'SSTG03',
    orderStatusPgi: 'Pending', declarationK2: 'K2-103', outboundRemarks: 'SPQ issue', document: 'BL-3003',
  },
  {
    section: 'outbound', critical: '—', orderDate: '2026-12-01', ciplDate: '2026-12-05',
    customer: 'Customer C', dnNumber: 'DN-8004', dnDesc: 'WAVE 48 - Local', waveName: 'WAVE 48',
    orderLine: 'L03', shipmentMode: 'LAND', pltsQty: '6', ctnQty: '48', forwarder: 'Swift Logistics',
    collectionDate: '2026-12-06', goodsCollected: 'Yes', stagedLocation: 'SSTG01',
    orderStatusPgi: 'CLOSED', declarationK2: 'K2-104', outboundRemarks: '', document: 'BOL-1004',
  },
  {
    section: 'outbound', critical: 'CRITICAL', orderDate: '2026-12-02', ciplDate: '2026-12-06',
    customer: 'EMS Malaysia', dnNumber: 'DN-8005', dnDesc: 'WAVE 49 - Critical', waveName: 'WAVE 49',
    orderLine: 'L01', shipmentMode: 'AIR', pltsQty: '3', ctnQty: '24', forwarder: 'AirFreight Co',
    collectionDate: '2026-12-07', goodsCollected: 'No', stagedLocation: 'SSTG02',
    orderStatusPgi: 'Pending', declarationK2: 'K2-105', outboundRemarks: 'PGI not posted', document: 'AWB-2005',
  },
];

export const PALLET_DEFAULTS = {
  'ISO 1200x1000': { l: 120, w: 100, h: 150, maxWeight: 1000, stackable: true },
  'Euro 1200x800': { l: 120, w: 80, h: 144, maxWeight: 800, stackable: true },
  'Square 1100x1100': { l: 110, w: 110, h: 150, maxWeight: 900, stackable: false },
  'Standard 48x40': { l: 122, w: 102, h: 152, maxWeight: 1100, stackable: true },
};

export const buildDemoDataset = () => {
  const inbound = parseRows(INBOUND_DEMO, 'inbound').map((r, i) => ({
    ...r, id: `inbound|${i}`,
    dims: PALLET_DEFAULTS[r.palletType] || PALLET_DEFAULTS['ISO 1200x1000'],
    vasActivity: r.status === 'CLOSED' ? 'Palletization' : 'Labeling',
    vasStatus: r.status === 'CLOSED' ? 'Complete' : 'Pending',
  }));
  const outbound = parseRows(OUTBOUND_DEMO, 'outbound').map((r, i) => ({
    ...r, id: `outbound|${i}`,
    dims: { l: 120, w: 100, h: 150, maxWeight: 1000, stackable: true },
    vasActivity: 'K2 & CIPL Check',
    vasStatus: r.orderStatusPgi === 'CLOSED' ? 'Complete' : 'Pending',
  }));
  return { inbound, outbound };
};

/* Pallet dimension record for VAS breakdown table */
export const palletRecordFrom = (src) => {
  const section = src.section;
  const dims = src.dims || { l: 120, w: 100, h: 150, maxWeight: 1000, stackable: true };
  const plts = section === 'inbound' ? num(src.totalPlts) : num(src.pltsQty);
  const ctgs = section === 'inbound' ? num(src.totalCtgs) : num(src.ctnQty);
  const l = num(dims.l), w = num(dims.w), h = num(dims.h);
  const cbmPerPallet = (l * w * h) / 1_000_000; // cm -> m3
  const footprintM2 = (l * w) / 10_000;
  return {
    id: src.id,
    section,
    shipmentId: src.shipmentId || src.dnNumber || '—',
    party: section === 'inbound' ? src.supplier : src.customer,
    palletType: src.palletType || '—',
    plts,
    ctgs,
    stagedLocation: section === 'outbound' ? (src.stagedLocation || '—') : (src.status || '—'),
    status: normaliseStatus(src.status, section),
    dimsL: l, dimsW: w, dimsH: h,
    dimsUnit: 'cm',
    grossWeight: src.grossWeight || '',
    vasActivity: src.vasActivity || '—',
    vasStatus: src.vasStatus || '—',
    cbmPerPallet: round2(cbmPerPallet),
    totalCbm: round2(cbmPerPallet * plts),
    footprintM2: round2(footprintM2),
    ctnPerPlt: plts > 0 ? round2(ctgs / plts) : 0,
    updatedAt: Date.now(),
  };
};

export const computePalletKpis = (records) => {
  const totalPlts = records.reduce((s, r) => s + r.plts, 0);
  const totalCtgs = records.reduce((s, r) => s + r.ctgs, 0);
  const totalCbm = records.reduce((s, r) => s + r.totalCbm, 0);
  const totalFootprint = records.reduce((s, r) => s + r.footprintM2 * r.plts, 0);
  const pendingDim = records.filter((r) => !r.dimsL || r.dimsL <= 0).length;
  return { totalPlts, totalCtgs, totalCbm: round2(totalCbm), totalFootprint: round2(totalFootprint), pendingDim };
};
