import { useMemo, useState } from 'react';
import { Search, X, Download, FileSpreadsheet, Truck as ShippingTruck, AlertTriangle, Circle, CheckCircle } from 'lucide-react';
import { GlowCard, StatusBadge, SectionHeader, EmptyState } from '../components/ui.jsx';
import { outboundKpis } from '../lib/utils.js';
import { fmtDate, clean } from '../lib/excel.js';
import * as XLSX from 'xlsx';

export const OUTBOUND_COLUMNS = [
  { key: 'critical', label: 'Critical SPQ/DNL', render: (r) => {
    if (r.critical === 'CRITICAL') return <span className="pill border border-red-500/30 bg-red-500/10 text-red-300 font-bold">CRITICAL</span>;
    return <span className="pill border border-sky-300/15 bg-navy-800 text-slate-300">—</span>;
  } },
  { key: 'orderDate', label: 'Order Date', render: (r) => fmtDate(r.orderDate) },
  { key: 'ciplDate', label: 'CIPL Date', render: (r) => fmtDate(r.ciplDate) },
  { key: 'customer', label: 'EMS / Customer' },
  { key: 'dnNumber', label: 'DN Number', render: (r) => <span className="font-mono font-bold text-cyan-200">{r.dnNumber}</span> },
  { key: 'dnDesc', label: 'DN Description / Wave', render: (r) => <div><p className="font-semibold text-slate-100 truncate">{r.dnDesc}</p><p className="text-[10px] text-slate-500 truncate">{r.waveName}</p></div> },
  { key: 'orderLine', label: 'Order LINE' },
  { key: 'shipmentMode', label: 'Mode', render: (r) => <span className={`pill ${r.shipmentModeNorm === 'SEA' ? 'border-violet-500/30 bg-violet-500/10 text-violet-300' : 'border-sky-300/15 bg-navy-800 text-slate-300'}`}>{r.shipmentModeNorm || '—'}</span> },
  { key: 'pltsQty', label: 'PLTS QTY', render: (r) => <span className="tnum font-bold text-slate-100">{r.pltsQtyNum || r.pltsQty}</span> },
  { key: 'ctnQty', label: 'CTN QTY', render: (r) => <span className="tnum">{r.ctnQtyNum || r.ctnQty}</span> },
  { key: 'forwarder', label: 'Forwarder' },
  { key: 'collectionDate', label: 'Collection Date', render: (r) => fmtDate(r.collectionDate) },
  { key: 'goodsCollected', label: 'Goods Collected', render: (r) => <span className={`pill ${r.goodsCollectedNorm === 'Yes' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-red-500/30 bg-red-500/10 text-red-300'}`}>{r.goodsCollectedNorm}</span> },
  { key: 'stagedLocation', label: 'Staged Location' },
  { key: 'orderStatusPgi', label: 'Order Status PGI', render: (r) => <StatusBadge value={r.orderStatusPgiNorm} /> },
  { key: 'declarationK2', label: 'Declaration (K2)' },
  { key: 'outboundRemarks', label: 'Remarks' },
  { key: 'document', label: 'Document' },
];

const CUSTOMER_FILTERS = () => [];
const MODE_FILTERS = ['All', 'LAND', 'AIR', 'SEA'];
const PGI_FILTERS = ['All', 'CLOSED', 'Pending'];
const COLLECTED_FILTERS = ['All', 'Yes', 'No'];

export default function Outbound({ outbound, onExport, onReload }) {
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState('All');
  const [customer, setCustomer] = useState('All');
  const [pgi, setPgi] = useState('All');
  const [collected, setCollected] = useState('All');
  const [criticalOnly, setCriticalOnly] = useState(false);
  const [selected, setSelected] = useState(null);

  const ok = outboundKpis(outbound);

  const customers = useMemo(() => [...new Set(outbound.map((r) => r.customer).filter(Boolean))].sort(), [outbound]);

  const filtered = useMemo(() => {
    let rows = outbound;
    if (search) {
      const s = search.toLowerCase();
      rows = rows.filter((r) => [r.dnNumber, r.customer, r.poNo, r.invoiceNo, r.forwarder].some((v) => String(v || '').toLowerCase().includes(s)));
    }
    if (mode !== 'All') rows = rows.filter((r) => r.shipmentModeNorm === mode);
    if (customer !== 'All') rows = rows.filter((r) => r.customer === customer);
    if (pgi !== 'All') rows = rows.filter((r) => r.orderStatusPgiNorm === pgi);
    if (collected !== 'All') rows = rows.filter((r) => r.goodsCollectedNorm === collected);
    if (criticalOnly) rows = rows.filter((r) => r.critical === 'CRITICAL');
    return rows;
  }, [outbound, search, mode, customer, pgi, collected, criticalOnly]);

  const exportCsv = () => {
    const ws = XLSX.utils.json_to_sheet(filtered.map((r) => ({
      'DN NUMBER': r.dnNumber, 'EMS / CUSTOMER': r.customer, 'ORDER DATE': r.orderDate, 'CIPL DATE': r.ciplDate,
      'DN DESCRIPTION': r.dnDesc, 'WAVE NAME': r.waveName, 'ORDER LINE': r.orderLine, 'SHIPMENT MODE': r.shipmentModeNorm,
      'PLTS QTY': r.pltsQtyNum, 'CTN QTY': r.ctnQtyNum, FORWARDER: r.forwarder, 'COLLECTION DATE': r.collectionDate,
      'GOODS COLLECTED': r.goodsCollectedNorm, 'STAGED LOCATION': r.stagedLocation, 'ORDER STATUS PGI': r.orderStatusPgiNorm,
      'DECLARATION FORM (K2)': r.declarationK2, REMARKS: r.outboundRemarks, DOCUMENT: r.document, CRITICAL: r.critical,
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'in');
    XLSX.writeFile(wb, `outbound-export-${new Date().toISOString().slice(0, 10)}.xlsx`);
    onExport && onExport();
  };

  if (!outbound || outbound.length === 0) {
    return (
      <EmptyState
        title="No outbound data"
        description="Load the Outbound Tracker Excel from Settings → Data Sources, or use the built-in demo dataset to explore the layout."
        action={onReload}
        actionLabel="Load demo data"
      />
    );
  }

  return (
    <div>
      <SectionHeader
        title="Outbound — Order Tracker"
        subtitle={`${ok.dns} DNs · ${ok.pgiClosed} PGI Closed · ${ok.pgiPending} Pending · ${ok.critical} Critical · ${ok.totalPlts} PLTS · ${ok.totalCtgs} CTNS`}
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
        <GlowCard variant="cyan" className="p-4" title="Total DNs" titleIcon={ShippingTruck}>
          <p className="text-3xl font-black text-slate-100 tnum">{ok.dns}</p>
          <p className="text-[11px] text-slate-500 mt-1">Order / DN rows</p>
        </GlowCard>
        <GlowCard variant="emerald" className="p-4" title="PGI Closed" titleIcon={CheckCircle}>
          <p className="text-3xl font-black text-emerald-300 tnum">{ok.pgiClosed}</p>
          <p className="text-[11px] text-slate-500 mt-1">Order Status PGI closed</p>
        </GlowCard>
        <GlowCard variant="amber" className="p-4" title="PGI Pending" titleIcon={Circle}>
          <p className="text-3xl font-black text-amber-300 tnum">{ok.pgiPending}</p>
          <p className="text-[11px] text-slate-500 mt-1">Awaiting PGI post</p>
        </GlowCard>
        <GlowCard variant="red" className="p-4" title="Critical SPQ/DNL" titleIcon={AlertTriangle}>
          <p className="text-3xl font-black text-red-300 tnum">{ok.critical}</p>
          <p className="text-[11px] text-slate-500 mt-1">Escalate immediately</p>
        </GlowCard>
        <GlowCard variant="cyan" className="p-4" title="Goods Collected" titleIcon={ShippingTruck}>
          <p className="text-2xl font-black text-cyan-200 tnum">{ok.collected}</p>
          <p className="text-[11px] text-slate-500 mt-1">{ok.uncollected} uncollected · {ok.totalPlts} PLTS · {ok.totalCtgs} CTNS</p>
        </GlowCard>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            className="input pl-10"
            placeholder="Search by DN Number, EMS/Customer, Forwarder or Document…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <select value={mode} onChange={(e) => setMode(e.target.value)} className="select w-[110px]">
            {MODE_FILTERS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <select value={pgi} onChange={(e) => setPgi(e.target.value)} className="select w-[110px]">
            {PGI_FILTERS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select value={collected} onChange={(e) => setCollected(e.target.value)} className="select w-[130px]">
            {COLLECTED_FILTERS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={customer} onChange={(e) => setCustomer(e.target.value)} className="select w-[150px]">
            <option value="All">Customer (All)</option>
            {customers.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button onClick={() => setCriticalOnly(!criticalOnly)} className={`pill ${criticalOnly ? 'border-red-500/40 bg-red-500/15 text-red-300 font-bold' : 'border-sky-300/15 bg-navy-800 text-slate-400'}`}>
            Critical Only {criticalOnly ? '✓' : ''}
          </button>
        </div>
      </div>

      {/* Table */}
      <GlowCard variant="cyan" className="p-0 overflow-hidden">
        <div className="max-h-[600px] overflow-auto">
          <table className="w-full text-left border-collapse min-w-[1200px]">
            <thead>
              <tr>
                {OUTBOUND_COLUMNS.map((col) => <th key={col.key} className="th">{col.label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-300/5">
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-sky-300/5 cursor-pointer transition" onClick={() => setSelected(row)}>
                  {OUTBOUND_COLUMNS.map((col) => (
                    <td key={col.key} className="td border-t border-sky-300/5">
                      {col.render ? col.render(row) : (row[col.key] || '—')}
                    </td>
                  ))}
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={OUTBOUND_COLUMNS.length} className="td text-center text-slate-500 py-10">No orders match your filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 border-t border-sky-300/10 text-[11px] text-slate-500 flex items-center justify-between">
          <span>Showing {filtered.length} of {outbound.length} orders</span>
          <span>Click a row for full details</span>
        </div>
      </GlowCard>

      {/* Detail drawer */}
      {selected && (
        <OrderDrawer row={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}

function OrderDrawer({ row, onClose }) {
  const fields = [
    ['DN Number', row.dnNumber], ['EMS / Customer', row.customer], ['Order Date', fmtDate(row.orderDate)],
    ['CIPL Date', fmtDate(row.ciplDate)], ['WAVE NAME', row.waveName], ['DN Description', row.dnDesc],
    ['Order LINE', row.orderLine], ['Shipment Mode', row.shipmentModeNorm], ['PLTS QTY', row.pltsQty],
    ['CTN QTY', row.ctnQty], ['FORWARDER', row.forwarder], ['Collection Date', fmtDate(row.collectionDate)],
    ['Goods Collected', row.goodsCollectedNorm], ['Staged Location', row.stagedLocation],
    ['Order Status PGI', row.orderStatusPgiNorm], ['Declaration Form (K2)', row.declarationK2],
    ['Remarks', row.outboundRemarks || '—'], ['DOCUMENT', row.document || '—'],
    ['Critical SPQ / DNL Criteria', row.critical || '—'],
  ];
  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative w-full max-w-md bg-navy-850 border-l border-sky-300/15 shadow-2xl overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-navy-850/95 backdrop-blur border-b border-sky-300/10 px-5 py-4 flex items-start justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300/80">Outbound Order</p>
            <h3 className="text-xl font-black text-slate-100 font-mono">{row.dnNumber}</h3>
            <p className="text-xs text-slate-500">{row.customer} · {row.waveName}</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg border border-sky-300/15 hover:bg-navy-700"><X size={16} /></button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <div className="flex gap-2">
            <StatusBadge value={row.orderStatusPgiNorm} size="lg" />
            {row.goodsCollectedNorm === 'Yes' && <StatusBadge value="Yes" size="lg" />}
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
          <p className="text-[11px] text-slate-600">Source: Outbound Sheet · “—” where blank.</p>
        </div>
      </div>
    </div>
  );
}
