import { Truck, Warehouse, Cog, Package, AlertTriangle, Bell, Info, ArrowRight, CheckCircle2, Clock, Boxes } from 'lucide-react';
import { GlowCard, StatusBadge } from '../components/ui.jsx';
import { ThroughputChart, RadialGauge } from '../components/charts.jsx';
import { inboundKpis, outboundKpis, generateAlerts, computeFlow } from '../lib/utils.js';
import { fmtDate } from '../lib/excel.js';

export default function Overview({ inbound, outbound, vasRecords, onNavigate }) {
  const ik = inboundKpis(inbound);
  const ok = outboundKpis(outbound);
  const alerts = generateAlerts(inbound, outbound);
  const flow = computeFlow(inbound, outbound);

  const totalOperations = inbound.length + outbound.length;
  const overallPct = totalOperations ? Math.round(((ik.closed + ok.pgiClosed) / totalOperations) * 100) : 0;

  const throughput = [
    { t: '8am', inbound: 120, outbound: 90, vas: 60, putaway: 70 },
    { t: '9am', inbound: 140, outbound: 110, vas: 75, putaway: 80 },
    { t: '12pm', inbound: 180, outbound: 150, vas: 110, putaway: 120 },
    { t: '3pm', inbound: 220, outbound: 190, vas: 140, putaway: 150 },
    { t: '6pm', inbound: 260, outbound: 230, vas: 170, putaway: 190 },
    { t: '9pm', inbound: 300, outbound: 270, vas: 210, putaway: 230 },
  ];

  const flowIcons = [Truck, Warehouse, Package, Cog];

  return (
    <div className="min-h-full">
      {/* KPI STRIP */}
      <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4 mb-6">
        <div className="p-5 rounded-2xl border border-cyan-500/20 bg-navy-900">
          <div className="mb-1 flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl border border-cyan-400/30 bg-cyan-500/10 flex items-center justify-center">
              <Truck size={20} className="text-cyan-300" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-100 leading-none">INBOUND</p>
              <p className="text-[11px] text-slate-500 mt-0.5">Received → WMS Confirmed</p>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <p className="text-4xl font-black text-slate-100 tnum">{ik.shipments}<span className="text-base font-bold text-slate-500 ml-1">Shipments</span></p>
            <RadialGauge label="On Track" value={ik.shipments ? Math.round((ik.closed / ik.shipments) * 100) : 0} size={72} color="#22d3ee" />
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-emerald-500/20 bg-navy-900">
          <div className="mb-1 flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl border border-emerald-400/30 bg-emerald-500/10 flex items-center justify-center">
              <Warehouse size={20} className="text-emerald-300" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-100 leading-none">PUT-AWAY</p>
              <p className="text-[11px] text-slate-500 mt-0.5">To Storage Location</p>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <p className="text-4xl font-black text-slate-100 tnum">{Math.max(0, ik.shipments - ik.open)}<span className="text-base font-bold text-slate-500 ml-1">DNs</span></p>
            <RadialGauge label="On Track" value={ik.shipments ? Math.round(((ik.shipments - ik.open) / ik.shipments) * 100) : 0} size={72} color="#10b981" />
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-amber-500/20 bg-navy-900">
          <div className="mb-1 flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl border border-amber-400/30 bg-amber-500/10 flex items-center justify-center">
              <Package size={20} className="text-amber-300" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-100 leading-none">OUTBOUND</p>
              <p className="text-[11px] text-slate-500 mt-0.5">Staging → Dispatch</p>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <p className="text-4xl font-black text-slate-100 tnum">{ok.dns}<span className="text-base font-bold text-slate-500 ml-1">Orders</span></p>
            <RadialGauge label="On Track" value={ok.dns ? Math.round((ok.pgiClosed / ok.dns) * 100) : 0} size={72} color="#f59e0b" />
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-violet-500/20 bg-navy-900">
          <div className="mb-1 flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl border border-violet-400/30 bg-violet-500/10 flex items-center justify-center">
              <Cog size={20} className="text-violet-300" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-100 leading-none">VAS</p>
              <p className="text-[11px] text-slate-500 mt-0.5">Processing → Completion</p>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <p className="text-4xl font-black text-slate-100 tnum">{vasRecords.length}<span className="text-base font-bold text-slate-500 ml-1">Orders</span></p>
            <RadialGauge label="On Track" value={vasRecords.length ? Math.round((vasRecords.filter((r) => r.vasStatus === 'Complete').length / vasRecords.length) * 100) : 0} size={72} color="#a855f7" />
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-sky-500/20 bg-navy-900 col-span-2 xl:col-span-1">
          <div className="mb-1 flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl border border-sky-300/20 bg-navy-800/80 flex items-center justify-center">
              <Boxes size={20} className="text-slate-200" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300/70 leading-none">Total Warehouse Operations</p>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <p className="text-4xl font-black text-slate-100 tnum">{totalOperations.toLocaleString()}<span className="text-base font-bold text-slate-500 ml-1">Shipments/DNs</span></p>
            <RadialGauge label="Overall" value={overallPct} size={72} color="#22d3ee" />
          </div>
        </div>
      </div>

      {/* WAREHOUSE FLOW + ALERTS */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-6">
        <GlowCard variant="cyan" className="xl:col-span-2 p-5" title="Warehouse Flow" titleIcon={Package}>
          <div className="flex flex-col lg:flex-row items-center gap-2">
            {flow.map((stage, idx) => {
              const Icon = flowIcons[idx];
              const colorClasses = ['border-cyan-400/30 bg-cyan-500/10 text-cyan-300', 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300', 'border-amber-400/30 bg-amber-500/10 text-amber-300', 'border-violet-400/30 bg-violet-500/10 text-violet-300'];
              return (
                <div key={stage.key} className="flex items-center gap-2 flex-1 w-full">
                  <div className="flex-1 text-center">
                    <div className={`mx-auto w-14 h-14 rounded-2xl border flex items-center justify-center mb-2 shadow-card ${colorClasses[idx]}`}>
                      <Icon size={26} />
                    </div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-200">{stage.label}</p>
                    <p className="text-lg font-black text-slate-100 tnum">{stage.count.toLocaleString()}</p>
                    <p className="text-xs font-semibold text-slate-500 tnum">{stage.pct}%</p>
                  </div>
                  {idx < flow.length - 1 && <ArrowRight size={18} className="text-sky-300/50 hidden lg:block" />}
                </div>
              );
            })}
          </div>
        </GlowCard>

        <GlowCard variant="red" className="p-5" title="Live Alerts & Exceptions" titleIcon={Bell}
          actions={<button onClick={() => onNavigate('reports')} className="ml-auto text-[11px] font-bold text-cyan-300 hover:underline">View All →</button>}>
          <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
            {alerts.length === 0 && (
              <div className="text-center py-6 text-slate-500 text-sm flex flex-col items-center gap-2">
                <CheckCircle2 size={22} className="text-emerald-400" />
                <p>All clear — no exceptions.</p>
              </div>
            )}
            {alerts.map((a) => (
              <div key={a.id} className="flex gap-3 rounded-xl border border-sky-300/10 bg-navy-800/60 p-3">
                <div className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${a.severity === 'high' ? 'bg-red-400' : a.severity === 'medium' ? 'bg-amber-400' : 'bg-sky-400'}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-slate-100 truncate">{a.title}</p>
                  <p className="text-[12px] text-slate-400 leading-snug">{a.text}</p>
                </div>
                <span className="text-[11px] text-slate-500 font-mono shrink-0">{a.time}</span>
              </div>
            ))}
          </div>
        </GlowCard>
      </div>

      <footer className="mt-6 flex items-center justify-between text-[11px] text-slate-600 border-t border-navy-800 pt-4">
        <span>JABIL | Control Tower · Real-time Operational Visibility</span>
        <span>Data Refreshed: {fmtDate(new Date())}</span>
      </footer>
    </div>
  );
}
