import { useMemo, useState } from 'react';
import { useEffect } from 'react';
import { Search, X, Download, FileSpreadsheet, Boxes, AlertTriangle, Edit2, Trash2, Save, AlertCircle } from 'lucide-react';
import { GlowCard, StatusBadge, SectionHeader, EmptyState, Table } from '../components/ui.jsx';
import { palletRecordFrom, computePalletKpis } from '../lib/demo.js';
import { PALLET_DEFAULTS } from '../lib/demo.js';

const PRESETS = [
  { name: 'ISO / Malaysian Standard', key: 'ISO 1200x1000', l: 120, w: 100, h: 150, maxWeight: 1000 },
  { name: 'Euro Pallet', key: 'Euro 1200x800', l: 120, w: 80, h: 144, maxWeight: 800 },
  { name: 'Square / Export', key: 'Square 1100x1100', l: 110, w: 110, h: 150, maxWeight: 900 },
  { name: 'Standard 48x40', key: 'Standard 48x40', l: 122, w: 102, h: 152, maxWeight: 1100 },
];

export default function Vas({ vasRecords, onExport }) {
  const [records, setRecords] = useState(vasRecords);
  const [editing, setEditing] = useState(null); // record id
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [form, setForm] = useState({ l: '', w: '', h: '', maxWeight: '', stackable: true });

  useEffect(() => {
    setRecords(vasRecords);
  }, [vasRecords]);

  const kpis = computePalletKpis(records);

  const filtered = records.filter((r) => {
    if (search) {
      const s = search.toLowerCase();
      return [r.shipmentId, r.party, r.palletType, r.stagedLocation, r.status].some((v) => String(v || '').toLowerCase().includes(s));
    }
    return true;
  });

  const cbmPerPallet = (l, w, h) => ((l || 0) * (w || 0) * (h || 0)) / 1_000_000;
  const footprintM2 = (l, w) => ((l || 0) * (w || 0)) / 10_000;

  const applyPreset = (p) => {
    setForm({ l: p.l, w: p.w, h: p.h, maxWeight: p.maxWeight, stackable: p.stackable });
  };

  const dimensionsCols = [
    { key: 'shipmentId', label: 'Shipment / DN' },
    { key: 'party', label: 'Supplier / Customer' },
    { key: 'palletType', label: 'Pallet Type' },
    { key: 'plts', label: 'Plts', render: (r) => <span className="tnum font-bold">{r.plts}</span> },
    { key: 'ctgs', label: 'Ctgs', render: (r) => <span className="tnum">{r.ctgs}</span> },
    { key: 'lwh', label: 'Dims L×W×H (cm)', render: (r) => <span className="font-mono text-slate-100 tnum">{r.dimsL} × {r.dimsW} × {r.dimsH}</span> },
    { key: 'footprint', label: 'Footprint (m²)', render: (r) => <span className="tnum">{r.footprintM2}</span> },
    { key: 'cbm', label: 'CBM / Pallet', render: (r) => <span className="tnum text-emerald-300">{r.cbmPerPallet}</span> },
    { key: 'totalCbm', label: 'Total CBM', render: (r) => <span className="tnum font-semibold text-cyan-300">{r.totalCbm}</span> },
    { key: 'weight', label: 'Gross Weight (kg)', render: (r) => <input className="input p-0 px-1 h-7" defaultValue={r.grossWeight} /> },
    { key: 'activity', label: 'VAS Activity', render: (r) => <input className="input p-0 px-1 h-7" defaultValue={r.vasActivity} /> },
    { key: 'vasStatus', label: 'VAS Status', render: (r) => <StatusBadge value={r.vasStatus} /> },
    { key: 'action', label: 'Action', render: (r) => (
      <div className="flex gap-1">
        <button onClick={() => setEditing(r.id)} className="p-2 hover:bg-navy-700 rounded border border-sky-300/10"><Edit2 size={14} /></button>
        <button onClick={() => setRecords(records.filter((x) => x.id !== r.id))} className="p-2 hover:bg-red-500/10 rounded border border-sky-300/10 text-red-400"><Trash2 size={14} /></button>
      </div>
    )},
  ];

  return (
    <div>
      <SectionHeader
        title="VAS — Pallet Details & Dimensions Hub"
        subtitle={`${kpis.totalPlts} pallets · ${kpis.totalCtgs} cartons · ${kpis.totalCbm} CBM · ${kpis.totalFootprint} m² footprint · ${kpis.pendingDim} pending dimensions`}
        actions={
          <>
            <button className="btn-primary" onClick={() => onExport && onExport()}>
              <Download size={16} /> Export Excel
            </button>
          </>
        }
      />

      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-4">
        <GlowCard variant="cyan" className="p-4" title="Inbound Pallets" titleIcon={Boxes}>
          <p className="text-3xl font-black text-slate-100 tnum">{records.filter((r) => r.section === 'inbound').reduce((s, r) => s + r.plts, 0)}</p>
          <p className="text-[11px] text-slate-500 mt-1">Inbound TOTAL PLTS</p>
        </GlowCard>
        <GlowCard variant="amber" className="p-4" title="Outbound Pallets" titleIcon={Boxes}>
          <p className="text-3xl font-black text-amber-300 tnum">{records.filter((r) => r.section === 'outbound').reduce((s, r) => s + r.plts, 0)}</p>
          <p className="text-[11px] text-slate-500 mt-1">Outbound PLTS QTY</p>
        </GlowCard>
        <GlowCard variant="emerald" className="p-4" title="Total Cartons" titleIcon={Boxes}>
          <p className="text-3xl font-black text-emerald-300 tnum">{kpis.totalCtgs}</p>
          <p className="text-[11px] text-slate-500 mt-1">TOTAL CTNS + CTN QTY</p>
        </GlowCard>
        <GlowCard variant="violet" className="p-4" title="Total Volume (CBM)" titleIcon={Boxes}>
          <p className="text-3xl font-black text-violet-300 tnum">{kpis.totalCbm}</p>
          <p className="text-[11px] text-slate-500 mt-1">m³ across all pallets</p>
        </GlowCard>
        <GlowCard variant="cyan" className="p-4" title="Footprint (m²)" titleIcon={Boxes}>
          <p className="text-3xl font-black text-cyan-300 tnum">{kpis.totalFootprint}</p>
          <p className="text-[11px] text-slate-500 mt-1">L×W × pallet count</p>
        </GlowCard>
        <GlowCard variant="red" className="p-4" title="Pending Dimensions" titleIcon={AlertTriangle}>
          <p className="text-3xl font-black text-red-300 tnum">{kpis.pendingDim}</p>
          <p className="text-[11px] text-slate-500 mt-1">Records without L×W×H</p>
        </GlowCard>
      </div>

      {/* Dimension Calculator */}
      <GlowCard variant="cyan" className="p-5 mb-4" title="Pallet Dimension & Spec Calculator" titleIcon={Boxes}>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 items-end">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Preset</p>
            <div className="flex gap-1">
              {PRESETS.map((p) => (
                <button key={p.name} onClick={() => applyPreset(p)} className={`px-2 py-1 rounded border text-[11px] font-medium ${form.l === p.l && form.w === p.w ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200' : 'border-sky-300/15 bg-navy-800 text-slate-400'}`}>
                  {p.name}
                </button>
              ))}
            </div>
          </div>
          {[['l', 'Length (cm)'], ['w', 'Width (cm)'], ['h', 'Height (cm)'], ['maxWeight', 'Max Weight (kg)']].map(([key, label]) => (
            <div key={key}>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">{label}</p>
              <input className="input text-center" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </div>
          ))}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1 flex items-center gap-2">
              <input type="checkbox" checked={form.stackable} onChange={(e) => setForm({ ...form, stackable: e.target.checked })} className="accent-cyan-400" /> Stackable
            </p>
          </div>
          <div className="flex-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Results</p>
            <div className="space-y-1 text-sm">
              <p>Footprint: <span className="tnum font-bold text-cyan-300">{footprintM2(Number(form.l), Number(form.w))} m²</span></p>
              <p>CBM / pallet: <span className="tnum font-bold text-emerald-300">{cbmPerPallet(Number(form.l), Number(form.w), Number(form.h))} m³</span></p>
            </div>
          </div>
        </div>
      </GlowCard>

      {/* Pallet Breakdown Table */}
      <GlowCard variant="cyan" className="p-0 overflow-hidden" title="Pallet Breakdown — Inbound + Outbound + VAS Assignments" titleIcon={Boxes}
        actions={<div className="flex items-center gap-2">
          <input className="input w-[200px] placeholder-slate-500" placeholder="Search DN / party / type…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <button onClick={() => setFilter('All')} className={`pill ${filter === 'All' ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200' : 'border-sky-300/15 text-slate-400'}`}>All</button>
          <button onClick={() => setFilter('Pending')} className={`pill ${filter === 'Pending' ? 'border-amber-500/30 bg-amber-500/10 text-amber-300' : 'border-sky-300/15 text-slate-400'}`}>Pending VAS</button>
        </div>
      }>
        <div className="max-h-[560px] overflow-auto">
          <table className="w-full text-left border-collapse min-w-[1400px]">
            <thead>
              <tr>
                {dimensionsCols.map((col) => <th key={col.key} className="th">{col.label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-300/5">
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-sky-300/5 transition">
                  {dimensionsCols.map((col) => {
                    if (editing && editing === row.id) {
                      return <td key={col.key} className="td border-t border-sky-300/5 p-2">
                        {col.key === 'lwh' ? (
                          <div className="flex gap-1 items-baseline">
                            <input className="input w-16 text-center" defaultValue={row.dimsL} /> ×{' '}
                            <input className="input w-16 text-center" defaultValue={row.dimsW} /> ×{' '}
                            <input className="input w-16 text-center" defaultValue={row.dimsH} /> cm
                          </div>
                        ) : col.key === 'weight' ? (
                          <input className="input p-0 px-1 h-7" defaultValue={row.grossWeight} />
                        ) : col.key === 'activity' ? (
                          <input className="input p-0 px-1 h-7" defaultValue={row.vasActivity} />
                        ) : col.key === 'vasStatus' ? (
                          <select className="select p-0 px-1 h-7" defaultValue={row.vasStatus}>
                            <option>Pending</option><option>In Progress</option><option>Complete</option>
                          </select>
                        ) : col.key === 'action' ? (
                          <div className="flex gap-1">
                            <button onClick={(e) => {
                              e.stopPropagation();
                              const els = e.currentTarget.closest('td').querySelectorAll('input,select');
                              const l = Number(els[0].value), w = Number(els[1].value), h = Number(els[2].value);
                              setRecords(records.map((r) => r.id === row.id ? {
                                ...r, dimsL: l, dimsW: w, dimsH: h,
                                grossWeight: els[3].value, vasActivity: els[4].value, vasStatus: els[5].value,
                                cbmPerPallet: ((l*w*h)/1e6).toFixed(2), totalCbm: (((l*w*h)/1e6)*r.plts).toFixed(2),
                                footprintM2: ((l*w)/1e4).toFixed(2), ctnPerPlt: r.plts ? ((r.ctgs/r.plts).toFixed(2)) : 0,
                              } : r));
                              setEditing(null);
                            }} className="px-2 py-1 rounded bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold hover:bg-emerald-500/30"><Save size={14} /></button>
                            <button onClick={() => setEditing(null)} className="px-2 py-1 rounded hover:bg-navy-700 border border-sky-300/10 text-slate-400 text-[11px]">Cancel</button>
                          </div>
                        ) : col.render ? col.render(row) : row[col.key]}
                      </td>;
                    }
                    return <td key={col.key} className="td border-t border-sky-300/5">{col.render ? col.render(row) : (row[col.key] || '—')}</td>;
                  })}
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={dimensionsCols.length} className="td text-center text-slate-500 py-12">No pallet records. Load the trackers first.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 border-t border-sky-300/10 text-[11px] text-slate-500 flex items-center justify-between">
          <span>{kpis.totalPlts} PLTS · {kpis.totalCtgs} CTNS · {kpis.totalCbm} CBM · {kpis.totalFootprint} m²</span>
          <span>Click Edit to record L×W×H, weight, VAS activity & status per pallet</span>
        </div>
      </GlowCard>

      {/* Add new pallet profile row */}
      <GlowCard variant="violet" className="p-4 mb-6" title="Add / Save Pallet Dimension Profile" titleIcon={Save}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
          <input className="input" placeholder="Shipment / DN Number" defaultValue="" />
          <input className="input" placeholder="Supplier / Customer" defaultValue="" />
          <input className="input" placeholder="Plts" defaultValue="1" />
          <input className="input" placeholder="Ctgs" defaultValue="1" />
          <div className="flex items-end gap-2">
            <button onClick={() => {
              const n = Number(form.l), m = Number(form.w), h = Number(form.h);
              const lwh = n && m && h;
              const newRec = {
                id: `vas-new-${Date.now()}`,
                section: 'vas',
                shipmentId: '—', party: '—', palletType: 'Custom', plts: 1, ctgs: 1,
                dimsL: n || 0, dimsW: m || 0, dimsH: h || 0, dimsUnit: 'cm',
                grossWeight: form.maxWeight || '', vasActivity: '—', vasStatus: 'Pending',
                cbmPerPallet: lwh ? cbmPerPallet(n, m, h).toFixed(2) : 0,
                totalCbm: lwh ? cbmPerPallet(n, m, h).toFixed(2) : 0,
                footprintM2: footprintM2(n, m).toFixed(2), ctnPerPlt: 1,
                stagedLocation: 'VAS', status: 'OPEN', updatedAt: Date.now(),
              };
              setRecords([...records, newRec]);
            }} className="btn-primary">
              <Save size={16} /> Add Profile
            </button>
          </div>
        </div>
      </GlowCard>
    </div>
  );
}
