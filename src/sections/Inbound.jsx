import { useMemo, useState } from 'react';
import { Search, X, Download, FileSpreadsheet, Truck, AlertTriangle, Circle, CheckCircle } from 'lucide-react';
import { GlowCard, StatusBadge, SectionHeader, EmptyState } from '../components/ui.jsx';
import { inboundKpis } from '../lib/utils.js';
import { fmtDate, fmtDateTime, clean } from '../lib/excel.js';
import * as XLSX from 'xlsx';

export const INBOUND_COLUMNS = [
  { key: 'outstandingDays', label: 'Outstanding Days', render: (r) => <span className="tnum font-bold text-slate-100">{r.outstandingDays || '—'}</span> },
  { key: 'supplier', label: 'Supplier', render: (r) => <div><p className="font-semibold text-slate-100">{r.supplier}</p><p className="text-[10px] text-slate-500">{r.autoSupplier}</p></div> },
  { key: 'type', label: 'Type', render: (r) => <span className={`pill border ${r.type === 'URGENT' ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-sky-300/15 bg-navy-800 text-slate-300'}`}>{r.type || '—'}</span> },
  { key: 'shipmentId', label: 'Shipment ID', render: (r) => <span className="font-mono font-bold text-cyan-200">{r.shipmentId}</span> },
  { key: 'waybill', label: 'Waybill' },
  { key: 'fclLcl', label: 'FCL/LCL' },
  { key: 'poNo', label: 'PO No.' },
  { key: 'invoiceNo', label: 'Invoice No.' },
  { key: 'qty', label: 'Qty' },
  { key: 'spq', label: 'SPQ' },
  { key: 'totalPlts', label: 'Total Plts', render: (r) => <span className="tnum font-bold text-slate-100">{r.totalPltsNum || r.totalPlts}</span> },
  { key: 'totalCtgs', label: 'Total Ctns', render: (r) => <span className="tnum">{r.totalCtgsNum || r.totalCtgs}</span> },
  { key: 'palletType', label: 'Pallet Type' },
  { key: 'customsNo', label: 'Customs / FZ Decl.' },
  { key: 'valueRm', label: 'Value (RM)', render: (r) => <span className="tnum font-mono text-emerald-300">{r.valueRmNum ? r.valueRmNum.toLocaleString() : '—'}</span> },
  { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
  { key: 'remark', label: 'Remark', render: (r) => {
    if (!r.remark) return <span className="text-slate-600">—</span>;
    if (r.remark === 'CLOSED' || r.remark === 'CLOSE') return <span className="pill border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">CLOSED</span>;
    if (r.remark === 'PENDING SORTING') return <span className="pill border border-orange-500/30 bg-orange-500/10 text-orange-300">PENDING SORTING</span>;
    return <span className="pill border border-amber-500/30 bg-amber-500/10 text-amber-300">{r.remark}</span>;
  }},
];

const QUICK_FILTERS = ['All', 'OPEN / Pending Sorting', 'CLOSED', 'Critical / Remarks', 'Free Zone / Customs'];

export default function Inbound({ inbound, onExport, onReload }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [selected, setSelected] = useState(null);

  const ik = inboundKpis(inbound);

  const filtered = useMemo(() => {
    let rows = inbound;
    if (search) {
      const s = search.toLowerCase();
      rows = rows.filter((r) => [r.shipmentId, r.poNo, r.invoiceNo, r.supplier, r.waybill].some((v) => String(v || '').toLowerCase().includes(s)));
    }
    if (filter === 'OPEN / Pending Sorting') rows = rows.filter((r) => r.status === 'OPEN' || r.remark === 'PENDING SORTING');
    if (filter === 'CLOSED') rows = rows.filter((r) => r.status === 'CLOSED');
    if (filter === 'Critical / Remarks') rows = rows.filter((r) => r.critical === 'CRITICAL' || String(r.additionalRemarks).toLowerCase().includes('spq') || String(r.additionalRemarks).toLowerCase().includes('po not') || r.remark === 'CRITICAL');
    if (filter === 'Free Zone / Customs') rows = rows.filter((r) => r.customsNo && clean(r.customsNo) !== '');
    return rows;
  }, [inbound, search, filter]);

  const exportCsv = () => {
    const ws = XLSX.utils.json_to_sheet(filtered.map((r) => ({
      'SHIPMENT ID': r.shipmentId, SUPPLIER: r.supplier, TYPE: r.type, WAYBILL: r.waybill, 'FCL/LCL': r.fclLcl,
      'PO NO.': r.poNo, 'INVOICE NO.': r.invoiceNo, QTY: r.qty, SPQ: r.spq, 'TOTAL PLTS': r.totalPlts, 'TOTAL CTNS': r.totalCtgs,
      STATUS: r.status, REMARK: r.remark, 'VALUE (RM)': r.valueRmNum, ETA: r.eta, 'ARRIVAL DATE': r.arrivalDate,
      'RECEIVED DATE': r.receivedDate, 'CLOSING DATE': r.closingDate, REMARKS: r.additionalRemarks,
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'in');
    XLSX.writeFile(wb, `inbound-export-${new Date().toISOString().slice(0, 10)}.xlsx`);
    onExport && onExport();
  };

  if (!inbound || inbound.length === 0) {
    return (
      <EmptyState
        title="No inbound data"
        description="Load the Inbound Tracker Excel from Settings → Data Sources, or use the built-in demo dataset to explore the layout."
        action={onReload}
        actionLabel="Load demo data"
      />
    );
  }

  return (
    <div>
      <SectionHeader
        title="Inbound — Shipment Tracker"
        subtitle={`${inbound.length} shipments · ${ik.open} OPEN · ${ik.closed} CLOSED · ${ik.totalPlts} PLTS · ${ik.totalCtgs} CTNS · RM ${ik.totalValue.toLocaleString()}`}
        actions={
          <>
            <button className="btn-primary" onClick={exportCsv}>
              <Download size={16} /> Export Excel
            </button>
          </>
        }
      />

      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
        <GlowCard variant="cyan" className="p-4" title="Shipments" titleIcon={Truck}>
          <p className="text-3xl font-black text-slate-100 tnum">{ik.shipments}</p>
          <p className="text-[11px] text-slate-500 mt-1">Total PO / DN rows</p>
        </GlowCard>
        <GlowCard variant="amber" className="p-4" title="OPEN" titleIcon={Circle}>
          <p className="text-3xl font-black text-amber-300 tnum">{ik.open}</p>
          <p className="text-[11px] text-slate-500 mt-1">Awaiting close / sorting</p>
        </GlowCard>
        <GlowCard variant="emerald" className="p-4" title="CLOSED" titleIcon={CheckCircle}>
          <p className="text-3xl font-black text-emerald-300 tnum">{ik.closed}</p>
          <p className="text-[11px] text-slate-500 mt-1">WMS confirmed</p>
        </GlowCard>
        <GlowCard variant="red" className="p-4" title="Pending Sorting" titleIcon={AlertTriangle}>
          <p className="text-3xl font-black text-orange-300 tnum">{ik.pendingSorting}</p>
          <p className="text-[11px] text-slate-500 mt-1">Needs sorting / MDU</p>
        </GlowCard>
        <GlowCard variant="cyan" className="p-4" title="Value (RM)" titleIcon={FileSpreadsheet}>
          <p className="text-2xl font-black text-cyan-200 tnum">{ik.totalValue.toLocaleString()}</p>
          <p className="text-[11px] text-slate-500 mt-1">{ik.totalPlts} PLTS · {ik.totalCtgs} CTNS · {ik.totalQty.toLocaleString()} QTY</p>
        </GlowCard>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            className="input pl-10"
            placeholder="Search by SHIPMENT ID, PO NO., INVOICE NO., SUPPLIER or WAYBILL…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`pill ${filter === f ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200' : 'border-sky-300/15 bg-navy-800/80 text-slate-400 hover:text-slate-200'}`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <GlowCard variant="cyan" className="p-0 overflow-hidden">
        <div className="max-h-[600px] overflow-auto">
          <table className="w-full text-left border-collapse min-w-[1100px]">
            <thead>
              <tr>
                {INBOUND_COLUMNS.map((col) => <th key={col.key} className="th">{col.label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-300/5">
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-sky-300/5 cursor-pointer transition" onClick={() => setSelected(row)}>
                  {INBOUND_COLUMNS.map((col) => (
                    <td key={col.key} className="td border-t border-sky-300/5">
                      {col.render ? col.render(row) : (row[col.key] || '—')}
                    </td>
                  ))}
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={INBOUND_COLUMNS.length} className="td text-center text-slate-500 py-10">No shipments match your filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 border-t border-sky-300/10 text-[11px] text-slate-500 flex items-center justify-between">
          <span>Showing {filtered.length} of {inbound.length} shipments</span>
          <span>Click a row for full details</span>
        </div>
      </GlowCard>

      {/* Detail drawer */}
      {selected && (
        <ShipmentDrawer row={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}

function ShipmentDrawer({ row, onClose }) {
  const fields = [
    ['SHIPMENT ID', row.shipmentId], ['SUPPLIER', row.supplier], ['AUTO SUPPLIER', row.autoSupplier],
    ['TYPE', row.type], ['WAYBILL', row.waybill], ['FCL/LCL', row.fclLcl],
    ['PO NO.', row.poNo], ['INVOICE NO.', row.invoiceNo], ['QTY', row.qty], ['SPQ', row.spq], ['COO', row.coo],
    ['TOTAL PLTS', row.totalPlts], ['TOTAL CTNS', row.totalCtgs], ['PALLET TYPE', row.palletType],
    ['VEHICLE NUMBER', row.vehicleNumber], ['CUSTOMS / FZ DECLARATION NO.', row.customsNo],
    ['VALUE (RM)', row.valueRmNum ? `RM ${row.valueRmNum.toLocaleString()}` : '—'],
    ['ETA', fmtDate(row.eta)], ['ARRIVAL DATE', fmtDate(row.arrivalDate)], ['ARRIVAL TIME', row.arrivalTime || '—'],
    ['ARRIVAL DATETIME', fmtDateTime(row.arrivalDateTime || row.arrivalDate)],
    ['RECEIVED DATE', fmtDate(row.receivedDate)], ['CLOSING DATE', fmtDate(row.closingDate)], ['CLOSING TIME', row.closingTime || '—'],
    ['CLOSING DATETIME', fmtDateTime(row.closingDateTime || row.closingDate)], ['CLOSED DATE', fmtDate(row.closedDate)],
    ['STATUS', row.status], ['REMARK', row.remark || '—'], ['OSD BY', row.osdBy || '—'],
    ['ADDITIONAL REMARKS', row.additionalRemarks || '—'], ['BILLING REMARKS', row.billingRemarks || '—'],
    ['OUTSTANDING DAYS', row.outstandingDays || row.outstandingDaysNum], ['DTS HOURS', row.dtsHours || '—'],
    ['CRITICAL SPQ / DNL', row.critical || '—'],
  ];
  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative w-full max-w-md bg-navy-850 border-l border-sky-300/15 shadow-2xl overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-navy-850/95 backdrop-blur border-b border-sky-300/10 px-5 py-4 flex items-start justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300/80">Inbound Shipment</p>
            <h3 className="text-xl font-black text-slate-100 font-mono">{row.shipmentId}</h3>
            <p className="text-xs text-slate-500">{row.supplier} · {row.poNo}</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg border border-sky-300/15 hover:bg-navy-700"><X size={16} /></button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <div className="flex gap-2">
            <StatusBadge value={row.status} size="lg" />
            {row.remark === 'PENDING SORTING' && <StatusBadge value="PENDING SORTING" size="lg" />}
            {row.critical === 'CRITICAL' && <StatusBadge value="CRITICAL" size="lg" />}
          </div>
          <div className="rounded-xl border border-sky-300/10 bg-navy-800/60 p-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
            {fields.map(([k, v]) => (
              <div key={k} className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">{k}</p>
                <p className="font-semibold text-slate-100 truncate">{v !== undefined && v !== '' ? v : '—'}</p>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-600">Source: Inbound Sheet · clean — empty cells are shown as “—”.</p>
        </div>
      </div>
    </div>
  );
}
