import fs from 'fs';
import XLSX from 'xlsx';

const ALIASES = {
  'OUTSTANDING DAYS': 'outstandingDays',
  'SUPPLIER': 'supplier',
  'TOTAL PLTS': 'totalPlts',
  'TOTAL CTNS': 'totalCtgs',
  'SPQ': 'spq',
  'SHIPMENT ID': 'shipmentId',
  'STATUS': 'status',
  'ADDITIONAL REMARKS': 'additionalRemarks',
};

function normKey(k) { return String(k || '').trim().toUpperCase().replace(/\s+/g, ' '); }

const buf = fs.readFileSync('excel-data/Inbound_Tracker.xlsx');
const wb = XLSX.read(buf, { type: 'buffer', cellDates: true });
console.log('Sheets:', wb.SheetNames);

// Use EXACT sheet name
let sheetName = 'Inbound Tracker DEC';
if (!wb.SheetNames.includes(sheetName)) {
  sheetName = wb.SheetNames[0];
}
console.log('Using sheet:', sheetName);

const ws = wb.Sheets[sheetName];
const raw = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
console.log('Total raw rows:', raw.length);

// Find header (first row with 3+ non-empty cells in header area)
let headerIdx = 0;
for (let i = 0; i < Math.min(15, raw.length); i++) {
  const row = raw[i] || [];
  const count = row.filter(c => c !== '' && c !== undefined && c !== null).length;
  console.log(`Row ${i}: ${count} non-empty cells`);
  if (count >= 3) { headerIdx = i; break; }
}

console.log('Header at idx:', headerIdx);
console.log('Headers:', (raw[headerIdx] || []).slice(0, 15).join(', '));

const dataRows = raw.slice(headerIdx + 1);
console.log('Data rows after header:', dataRows.length);

// Count non-empty rows
const nonEmpty = dataRows.filter(r => r.some(c => c !== '' && c !== undefined && c !== null));
console.log('Non-empty data rows:', nonEmpty.length);