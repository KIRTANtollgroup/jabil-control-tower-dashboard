import { useMemo, useState, useEffect } from 'react';
import { Search, X, Download, FileSpreadsheet, AlertTriangle, Circle, CheckCircle, Filter, RefreshCw } from 'lucide-react';
import { GlowCard, StatusBadge, SectionHeader, EmptyState } from '../components/ui.jsx';
import { fmtDate, fmtDateTime, clean, num, parseHotboardRows, normaliseHotboardStatus } from '../lib/excel.js';
import * as XLSX from 'xlsx';

export const HOTBOARD_COLUMNS = [
  { key: 'days', label: 'Days', render: (r) => <span className="tnum font-bold text-slate-100">{r.daysNum || r.days || '—'}</span> },
  { key: 'supplier', label: 'Supplier', render: (r) => <div><p className="font-semibold text-slate-100">{r.supplier}</p><p className="text-[10px] text-slate-500">{r.requesterName}</p></div> },
  { key: 'type', label: 'Type', render: (r) => {
    const isIMAC = r.supplier && (r.supplier.includes('IMAC') || r.supplier.includes('Onsemi') || r.supplier.includes('MURATA') || r.supplier.includes('YAGEO'));
    return <span className={`pill border ${isIMAC ? 'border-purple-500/30 bg-purple-500/10 text-purple-300' : 'border-amber-500/30 bg-amber-500/10 text-amber-300'}`}>
      {isIMAC ? 'IMAC' : 'HOTBOARD'}
    </span>;
  }},
  { key: 'jpn', label: 'JPN', render: (r) => <span className="font-mono font-bold text-purple-200">{r.jpn}</span> },
  { key: 'mpn', label: 'MPN', render: (r) => <span className="font-mono text-slate-200">{r.mpn}</span> },
  { key: 'po', label: 'PO', render: (r) => <span className="tnum font-mono text-cyan-200">{r.po}</span> },
  { key: 'qty', label: 'Qty', render: (r) => <span className="tnum font-bold text-slate-100">{r.qtyNum || r.qty}</span> },
  { key: 'footprint', label: 'Footprint' },
  { key: 'spq', label: 'SPQ' },
  { key: 'eta', label: 'ETA Dock Jabil', render: (r) => <span className="text-slate-300">{fmtDate(r.eta)}</span> },
  { key: 'forwarder', label: 'Forwarder' },
  { key: 'reference', label: 'Reference/Tracking' },
  { key: 'invoiceRef', label: 'Invoice/Reference' },
  { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
  { key: 'receivedDate', label: 'Received Date', render: (r) => <span className="text-slate-300">{fmtDate(r.receivedDate)}</span> },
  { key: 'receivedTime', label: 'Time (After 3pm = Next Day)' },
  { key: 'closedDate', label: 'Closed Date', render: (r) => <span className="text-slate-300">{fmtDate(r.closedDate)}</span> },
  { key: 'closingTime', label: 'Closing Time' },
  { key: 'daysOpen', label: 'Days Open', render: (r) => <span className="tnum font-bold text-slate-100">{r.daysNum || '—'}</span> },
  { key: 'remarks', label: 'Remarks', render: (r) => {
    if (!r.remarks) return <span className="text-slate-600">—</span>;
    return <span className="pill border border-amber-500/30 bg-amber-500/10 text-amber-300">{r.remarks}</span>;
  }},
];

const QUICK_FILTERS = ['All', 'IMAC', 'HOTBOARD', 'OPEN', 'CLOSED', 'Critical (>14 days)'];

export default function Hotboard({ hotboard, setHotboard, onExport, onReload }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [selected, setSelected] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  // Auto-refresh from bundled file every 30 seconds
  useEffect(() => {
    let mounted = true;

    const refresh = async () => {
      try {
        const res = await fetch('/data/hotboard.xlsx');
        if (!res.ok) throw new Error('Failed to fetch');
        const buf = await res.arrayBuffer();
        const { default: XLSX } = await import('xlsx');
        const wb = XLSX.read(buf, { type: 'array', cellDates: true });
        const sheetName = wb.SheetNames.includes('DEC') ? 'DEC' : wb.SheetNames[0];
        const ws = wb.Sheets[sheetName];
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

        // Parse and update if changed
        const parsed = parseHotboardRows(rows);
        if (mounted && JSON.stringify(parsed) !== JSON.stringify(hotboard)) {
          setHotboard(parsed);
          setLastUpdated(new Date());
        }
      } catch (e) {
        if (mounted) console.log('[HOTBOARD] Auto-refresh failed:', e.message);
      }
    };

    refresh();
    const interval = setInterval(refresh, 30000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  const hk = useMemo(() => hotboardKpis(hotboard), [hotboard]);

  const filtered = useMemo(() => {
    let rows = hotboard;
    if (search) {
      const s = search.toLowerCase();
      rows = rows.filter((r) => [r.jpn, r.po, r.mpn, r.supplier, r.reference, r.invoiceRef].some((v) => String(v || '').toLowerCase().includes(s)));
    }
    if (filter === 'IMAC') rows = rows.filter((r) => r.type === 'IMAC');
    if (filter === 'HOTBOARD') rows = rows.filter((r) => r.type === 'HOTBOARD');
    if (filter === 'OPEN') rows = rows.filter((r) => r.status === 'OPEN');
    if (filter === 'CLOSED') rows = rows.filter((r) => r.status === 'CLOSED');
    if (filter === 'Critical (>14 days)') rows = rows.filter((r) => r.daysNum > 14);
    return rows;
  }, [hotboard, search, filter]);

  const exportCsv = () => {
    const ws = XLSX.utils.json_to_sheet(filtered.map((r) => ({
      'DATE ADDED': fmtDate(r.dateAdded),
      'REQUESTER': r.requesterName,
      'JPN': r.jpn,
      'SUPPLIER': r.supplier,
      'MPN': r.mpn,
      'PO': r.po,
      'QTY': r.qtyNum,
      'FOOTPRINT': r.footprint,
      'SPQ': r.spq,
      'ETA DOCK JABIL': fmtDate(r.eta),
      'FORWARDER': r.forwarder,
      'REFERENCE': r.reference,
      'INVOICE REF': r.invoiceRef,
      'STATUS': r.status,
      'RECEIVED DATE': fmtDate(r.receivedDate),
      'RECEIVED TIME': r.receivedTime,
      'CLOSED DATE': fmtDate(r.closedDate),
      'CLOSING TIME': r.closingTime,
      'DAYS': r.daysNum,
      'REMARKS': r.remarks,
      'TYPE': r.type,
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Hotboard');
    XLSX.writeFile(wb, `hotboard-export-${new Date().toISOString().slice(0, 10)}.xlsx`);
    onExport && onExport();
  };

  const handleManualReload = async () => {
    try {
      const res = await fetch('/data/hotboard.xlsx');
      if (!res.ok) throw new Error('Failed to fetch');
      const buf = await res.arrayBuffer();
      const { default: XLSX } = await import('xlsx');
      const wb = XLSX.read(buf, { type: 'array', cellDates: true });
      const sheetName = wb.SheetNames.includes('DEC') ? 'DEC' : wb.SheetNames[0];
      const ws = wb.Sheets[sheetName];
      const raw = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });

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

      const parsed = parseHotboardRows(rows);
      setHotboard(parsed);
      setLastUpdated(new Date());
    } catch (e) {
      alert('Failed to reload: ' + e.message);
    }
  };

  if (!hotboard || hotboard.length === 0) {
    return (
      <EmptyState
        title="No Hotboard data"
        description="Place your Hotboard tracker at <code className='font-mono text-cyan-200'>public/data/hotboard.xlsx</code> with sheet 'DEC', then click Reload."
        action={handleManualReload}
        actionLabel="Reload from file"
      />
    );
  }

  return (
    <div>
      <SectionHeader
        title="Hotboard Tracker — IMAC & Hotboard"
        subtitle={`${hotboard.length} lines · ${hk.imac} IMAC · ${hk.hotboard} Hotboard · ${hk.open} OPEN · ${hk.closed} CLOSED · ${hk.critical} Critical (>14 days}`}
        actions={
          <>
            <button className="btn-ghost" onClick={handleManualReload} disabled={!hotboard.length}>
              <RefreshCw size={16} /> {lastUpdated ? `Last: ${fmtDateTime(lastUpdated)}` : 'Reload from Excel'}
            </button>
            <button className="btn-primary" onClick={exportCsv}>
              <Download size={16} /> Export Excel
            </button>
          </>
        }
      />

      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-4">
        <GlowCard variant="purple" className="p-4" title="IMAC Lines" titleIcon={FileSpreadsheet}>
          <p className="text-3xl font-black text-purple-300 tnum">{hk.imac}</p>
          <p className="text-[11px] text-slate-500 mt-1">{hk.imacOpen} OPEN · {hk.imacClosed} CLOSED</p>
        </GlowCard>
        <GlowCard variant="amber" className="p-4" title="Hotboard Lines" titleIcon={FileSpreadsheet}>
          <p className="text-3xl font-black text-amber-300 tnum">{hk.hotboard}</p>
          <p className="text-[11px] text-slate-500 mt-1">{hk.hotboardOpen} OPEN · {hk.hotboardClosed} CLOSED</p>
        </GlowCard>
        <GlowCard variant="emerald" className="p-4" title="OPEN" titleIcon={Circle}>
          <p className="text-3xl font-black text-emerald-300 tnum">{hk.open}</p>
          <p className="text-[11px] text-slate-500 mt-1">Awaiting closure</p>
        </GlowCard>
        <GlowCard variant="red" className="p-4" title="Critical >14 Days" titleIcon={AlertTriangle}>
          <p className="text-3xl font-black text-red-300 tnum">{hk.critical}</p>
          <p className="text-[11px] text-slate-500 mt-1">Needs escalation</p>
        </GlowCard>
        <GlowCard variant="cyan" className="p-4" title="Total Qty" titleIcon={FileSpreadsheet}>
          <p className="text-3xl font-black text-cyan-200 tnum">{hk.totalQty.toLocaleString()}</p>
          <p className="text-[11px] text-slate-500 mt-1">Units pending</p>
        </GlowCard>
        <GlowCard variant="violet" className="p-4" title="Total PO Value" titleIcon={FileSpreadsheet}>
          <p className="text-2xl font-black text-violet-200 tnum">RM {hk.totalPoValue.toLocaleString()}</p>
          <p className="text-[11px] text-slate-500 mt-1">Estimated</p>
        </GlowCard>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            className="input pl-10"
            placeholder="Search by JPN, PO, MPN, Supplier, Reference, Invoice Ref…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`pill ${filter === f ? 'border-purple-400/50 bg-purple-500/15 text-purple-200' : 'border-sky-300/15 bg-navy-800/80 text-slate-400 hover:text-slate-200'}`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <GlowCard variant="purple" className="p-0 overflow-hidden">
        <div className="max-h-[600px] overflow-auto">
          <table className="w-full text-left border-collapse min-w-[1400px]">
            <thead>
              <tr>
                {HOTBOARD_COLUMNS.map((col) => <th key={col.key} className="th">{col.label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-300/5">
              {filtered.map((row) => (
                <tr key={row.id} className={`hover:bg-sky-300/5 cursor-pointer transition ${row.type === 'IMAC' ? 'border-l-2 border-l-purple-500/50' : 'border-l-2 border-l-amber-500/50'}`} onClick={() => setSelected(row)}>
                  {HOTBOARD_COLUMNS.map((col) => (
                    <td key={col.key} className="td border-t border-sky-300/5">
                      {col.render ? col.render(row) : (row[col.key] || '—')}
                    </td>
                  ))}
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={HOTBOARD_COLUMNS.length} className="td text-center text-slate-500 py-10">No lines match your filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 border-t border-sky-300/10 text-[11px] text-slate-500 flex items-center justify-between">
          <span>Showing {filtered.length} of {hotboard.length} lines</span>
          <span>Click a row for full details · IMAC = purple, Hotboard = amber</span>
        </div>
      </GlowCard>

      {/* Detail drawer */}
      {selected && (
        <LineDrawer row={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}

function LineDrawer({ row, onClose }) {
  const fields = [
    ['DATE ADDED', fmtDate(row.dateAdded)], ['REQUESTER', row.requesterName], ['JPN', row.jpn],
    ['SUPPLIER', row.supplier], ['MPN', row.mpn], ['PO', row.po],
    ['QTY', row.qtyNum], ['FOOTPRINT', row.footprint], ['SPQ', row.spq],
    ['ETA DOCK JABIL', fmtDate(row.eta)], ['FORWARDER', row.forwarder],
    ['REFERENCE/TRACKING', row.reference], ['INVOICE REF', row.invoiceRef],
    ['STATUS', row.status], ['RECEIVED DATE', fmtDate(row.receivedDate)], ['RECEIVED TIME', row.receivedTime || '—'],
    ['CLOSED DATE', fmtDate(row.closedDate)], ['CLOSING TIME', row.closingTime || '—'],
    ['DAYS OPEN', row.daysNum], ['REMARKS', row.remarks || '—'], ['TYPE', row.type],
  ];
  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative w-full max-w-md bg-navy-850 border-l border-purple-300/15 shadow-2xl overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-navy-850/95 backdrop-blur border-b border-sky-300/10 px-5 py-4 flex items-start justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-purple-300/80">{row.type} Line</p>
            <h3 className="text-xl font-black text-slate-100 font-mono">{row.jpn}</h3>
            <p className="text-xs text-slate-500">{row.supplier} · PO: {row.po}</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg border border-sky-300/15 hover:bg-navy-700"><X size={16} /></button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <div className="flex gap-2">
            <StatusBadge value={row.status} size="lg" />
            <span className={`pill border ${row.type === 'IMAC' ? 'border-purple-500/30 bg-purple-500/10 text-purple-300' : 'border-amber-500/30 bg-amber-500/10 text-amber-300'}`}>
              {row.type}
            </span>
            {row.daysNum > 14 && <span className="pill border border-red-500/30 bg-red-500/10 text-red-300">CRITICAL &gt;14d</span>}
          </div>
          <div className="rounded-xl border border-sky-300/10 bg-navy-800/60 p-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
            {fields.map(([k, v]) => (
              <div key={k} className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">{k}</p>
                <p className="font-semibold text-slate-100 truncate">{v !== undefined && v !== '' ? v : '—'}</p>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-600">Source: Hotboard Tracker (DEC sheet) · auto-refreshed from Excel every 30s</p>
        </div>
      </div>
    </div>
  );
}

function hotboardKpis(rows) {
  const imacRows = rows.filter((r) => r.type === 'IMAC');
  const hotboardRows = rows.filter((r) => r.type === 'HOTBOARD');
  const openRows = rows.filter((r) => r.status === 'OPEN');
  const closedRows = rows.filter((r) => r.status === 'CLOSED');
  const criticalRows = rows.filter((r) => (r.daysNum || 0) > 14);
  return {
    imac: imacRows.length,
    imacOpen: imacRows.filter((r) => r.status === 'OPEN').length,
    imacClosed: imacRows.filter((r) => r.status === 'CLOSED').length,
    hotboard: hotboardRows.length,
    hotboardOpen: hotboardRows.filter((r) => r.status === 'OPEN').length,
    hotboardClosed: hotboardRows.filter((r) => r.status === 'CLOSED').length,
    open: openRows.length,
    closed: closedRows.length,
    critical: criticalRows.length,
    totalQty: rows.reduce((s, r) => s + (r.qtyNum || 0), 0),
    totalPoValue: rows.reduce((s, r) => s + (r.poValueNum || 0), 0),
  };
}