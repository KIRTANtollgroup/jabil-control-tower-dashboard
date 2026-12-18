import { useMemo, useState } from 'react';
import { Search, Warehouse, Clock, Circle, CheckCircle, AlertTriangle } from 'lucide-react';
import { GlowCard, StatusBadge, SectionHeader } from '../components/ui.jsx';
import { fmtDate, daysDiff } from '../lib/excel.js';

export default function Putaway({ inbound }) {
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('All');

  const stages = [
    { key: 'All', label: 'All Stages' },
    { key: 'OPEN', label: 'OPEN' },
    { key: 'PENDING SORTING', label: 'Pending Sorting' },
    { key: 'CLOSED', label: 'CLOSED' },
  ];

  const pipeline = useMemo(() => {
    const total = inbound.length || 1;
    return [
      { label: 'Received', count: inbound.length, pct: 100 },
      { label: 'Sorting', count: inbound.filter((r) => r.remark !== 'PENDING SORTING').length, pct: Math.round((inbound.filter((r) => r.remark !== 'PENDING SORTING').length / total) * 100) },
      { label: 'MDU Prep', count: inbound.length - inbound.filter((r) => r.status === 'OPEN').length, pct: Math.round(((inbound.length - inbound.filter((r) => r.status === 'OPEN').length) / total) * 100) },
      { label: 'WMS Confirmed', count: inbound.filter((r) => r.status === 'CLOSED').length, pct: Math.round((inbound.filter((r) => r.status === 'CLOSED').length / total) * 100) },
      { label: 'Pending Put-away', count: inbound.filter((r) => r.status === 'OPEN').length, pct: Math.round((inbound.filter((r) => r.status === 'OPEN').length / total) * 100) },
    ];
  }, [inbound]);

  let rows = inbound;
  if (search) {
    const s = search.toLowerCase();
    rows = rows.filter((r) => [r.shipmentId, r.poNo, r.supplier, r.palletType].some((v) => String(v || '').toLowerCase().includes(s)));
  }
  if (stage === 'OPEN') rows = rows.filter((r) => r.status === 'OPEN');
  if (stage === 'CLOSED') rows = rows.filter((r) => r.status === 'CLOSED');
  if (stage === 'PENDING SORTING') rows = rows.filter((r) => r.remark === 'PENDING SORTING');

  const backlog = inbound.filter((r) => r.status === 'OPEN').length;
  const high = inbound.filter((r) => r.outstandingDaysNum > 24 && r.status === 'OPEN').length;
  const med = inbound.filter((r) => r.outstandingDaysNum > 12 && r.outstandingDaysNum <= 24 && r.status === 'OPEN').length;
  const low = inbound.filter((r) => r.outstandingDaysNum <= 12 && r.status === 'OPEN').length;

  return (
    <div>
      <SectionHeader
        title="Put-away — Backlog & Stage Pipeline"
        subtitle="Derived from the Inbound Tracker: OPEN / PENDING SORTING forms the backlog; ageing from OUTSTANDING DAYS; Received → Sorting → MDU Prep → WMS Confirmed."
        actions={
          <div className="flex gap-1.5">
            {stages.map((s) => (
              <button key={s.key} onClick={() => setStage(s.key)} className={`pill ${stage === s.key ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200' : 'border-sky-300/15 bg-navy-800 text-slate-400'}`}>
                {s.label}
              </button>
            ))}
          </div>
        }
      />

      {/* Pipeline */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
        {pipeline.map((p, i) => {
          const colors = ['border-cyan-400/25 from-cyan-500/10', 'border-sky-300/15 from-navy-700/60', 'border-sky-300/15 from-navy-700/60', 'border-emerald-400/25 from-emerald-500/10', 'border-amber-400/25 from-amber-500/10'];
          return (
            <GlowCard key={p.label} variant={i === 3 ? 'emerald' : i === 4 ? 'amber' : 'cyan'} className="p-4" title={p.label} titleIcon={i === 0 ? Warehouse : Clock}>
              <p className="text-3xl font-black text-slate-100 tnum">{p.count}</p>
              <div className="mt-2 w-full h-1.5 rounded-full bg-navy-700/80 overflow-hidden">
                <div className="h-full rounded-full bg-cyan-400" style={{ width: `${p.pct}%` }} />
              </div>
              <p className="text-[11px] text-slate-500 mt-1 tnum">{p.pct}% of received</p>
            </GlowCard>
          );
        })}
      </div>

      {/* Priority summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <GlowCard variant="red" className="p-4" title="High (>24d)" titleIcon={AlertTriangle}>
          <p className="text-3xl font-black text-red-300 tnum">{high}</p>
          <p className="text-[11px] text-slate-500 mt-1">Immediate put-away priority</p>
        </GlowCard>
        <GlowCard variant="amber" className="p-4" title="Medium (13–24d)" titleIcon={Clock}>
          <p className="text-3xl font-black text-amber-300 tnum">{med}</p>
          <p className="text-[11px] text-slate-500 mt-1">Schedule today</p>
        </GlowCard>
        <GlowCard variant="emerald" className="p-4" title="Low (≤12d)" titleIcon={CheckCircle}>
          <p className="text-3xl font-black text-emerald-300 tnum">{low}</p>
          <p className="text-[11px] text-slate-500 mt-1">Normal flow</p>
        </GlowCard>
        <GlowCard variant="cyan" className="p-4" title="Total Backlog" titleIcon={Warehouse}>
          <p className="text-3xl font-black text-cyan-300 tnum">{backlog}</p>
          <p className="text-[11px] text-slate-500 mt-1">OPEN inbound rows</p>
        </GlowCard>
      </div>

      {/* Table */}
      <GlowCard variant="cyan" className="p-0 overflow-hidden" title="Put-away Backlog Detail" titleIcon={Warehouse}>
        <div className="px-4 pb-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input className="input pl-10" placeholder="Search SHIPMENT ID, PO NO., SUPPLIER, PALLET TYPE…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div className="max-h-[520px] overflow-auto">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr>
                <th className="th">Priority</th><th className="th">DN / Shipment</th><th className="th">PO No.</th>
                <th className="th">Qty (Plts)</th><th className="th">Ageing</th><th className="th">Location</th><th className="th">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-300/5">
              {rows.map((r) => {
                const priority = r.outstandingDaysNum > 24 ? 'High' : r.outstandingDaysNum > 12 ? 'Medium' : 'Low';
                const pcolor = priority === 'High' ? 'border-red-500/30 bg-red-500/10 text-red-300' : priority === 'Medium' ? 'border-amber-500/30 bg-amber-500/10 text-amber-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';
                return (
                  <tr key={r.id} className="hover:bg-sky-300/5 transition">
                    <td className="td border-t border-sky-300/5"><span className={`pill font-bold ${pcolor}`}>{priority}</span></td>
                    <td className="td border-t border-sky-300/5"><span className="font-mono font-bold text-cyan-200">{r.shipmentId}</span><span className="text-slate-500"> / {r.supplier}</span></td>
                    <td className="td border-t border-sky-300/5 font-mono tnum">{r.poNo}</td>
                    <td className="td border-t border-sky-300/5 tnum font-bold">{r.totalPltsNum}</td>
                    <td className="td border-t border-sky-300/5 tnum">{r.outstandingDaysNum}d · {r.type}</td>
                    <td className="td border-t border-sky-300/5">{r.palletType} · {r.vehicleNumber || '—'}</td>
                    <td className="td border-t border-sky-300/5"><StatusBadge value={r.status} /></td>
                  </tr>
                );
              })}
              {rows.length === 0 && <tr><td colSpan={7} className="td text-center text-slate-500 py-10">No rows in this stage.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 border-t border-sky-300/10 text-[11px] text-slate-500">Showing {rows.length} of {inbound.length} shipments</div>
      </GlowCard>

      <p className="mt-3 text-[11px] text-slate-600">Put-away is derived live — when CLOSED Date appears in the Inbound Tracker the row leaves this backlog automatically.</p>
    </div>
  );
}
