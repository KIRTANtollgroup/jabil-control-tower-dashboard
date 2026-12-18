import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, BarChart3, Printer, AlertTriangle, CheckCircle, Boxes, Truck, Cog } from 'lucide-react';

// ShippingTruck alias for icon
const ShippingTruck = Truck;
import { GlowCard, StatusBadge, SectionHeader } from '../components/ui.jsx';
import { inboundKpis, outboundKpis, generateAlerts } from '../lib/utils.js';
import { PALLET_DEFAULTS } from '../lib/demo.js';
import * as XLSX from 'xlsx';

export default function Reports({ inbound, outbound, vasRecords }) {
  const [period, setPeriod] = useState('Nov–Dec 2026');

  const ik = useMemo(() => inboundKpis(inbound), [inbound]);
  const ok = useMemo(() => outboundKpis(outbound), [outbound]);
  const alerts = useMemo(() => generateAlerts(inbound, outbound), [inbound, outbound]);

  // VAS aggregate
  const vasCompleted = vasRecords.filter((r) => r.vasStatus === 'Complete').length;
  const totalVasCbm = vasRecords.reduce((s, r) => s + Number(r.totalCbm || 0), 0);
  const palletTotals = {
    inPlts: inbound.reduce((s, r) => s + Number(r.totalPltsNum || 0), 0),
    inCtgs: inbound.reduce((s, r) => s + Number(r.totalCtgsNum || 0), 0),
    outPlts: outbound.reduce((s, r) => s + Number(r.pltsQtyNum || 0), 0),
    outCtgs: outbound.reduce((s, r) => s + Number(r.ctnQtyNum || 0), 0),
  };

  const exportSummary = () => {
    const wb = XLSX.utils.book_new();

    // Inbound sheet
    const wsIn = XLSX.utils.json_to_sheet(inbound.map((r) => ({
      'OUTSTANDING DAYS': r.outstandingDays, SUPPLIER: r.supplier, TYPE: r.type, 'SHIPMENT ID': r.shipmentId,
      WAYBILL: r.waybill, 'FCL/LCL': r.fclLcl, 'PO NO.': r.poNo, 'INVOICE NO.': r.invoiceNo, QTY: r.qty, SPQ: r.spq,
      COO: r.coo, 'TOTAL PLTS': r.totalPlts, 'TOTAL CTNS': r.totalCtgs, 'PALLET TYPE': r.palletType, 'VEHICLE NUMBER': r.vehicleNumber,
      'CUSTOMS / FZ DECLARATION NO.': r.customsNo, 'VALUE (RM)': r.valueRmNum, ETA: r.eta, 'ARRIVAL DATE': r.arrivalDate,
      'RECEIVED DATE': r.receivedDate, 'CLOSING DATE': r.closingDate, REMARK: r.remark, STATUS: r.status, 'OSD BY': r.osdBy,
      'ADDITIONAL REMARKS': r.additionalRemarks, 'BILLING REMARKS': r.billingRemarks, 'DTS HOURS': r.dtsHours,
    })));
    XLSX.utils.book_append_sheet(wb, wsIn, 'Inbound');

    // Outbound sheet
    const wsOut = XLSX.utils.json_to_sheet(outbound.map((r) => ({
      'Critical SPQ / DNL Criteria': r.critical, 'Order Date': r.orderDate, 'CIPL DATE': r.ciplDate,
      'EMS / Customer': r.customer, 'DN Number': r.dnNumber, 'DN Description': r.dnDesc, 'WAVE NAME': r.waveName,
      SPQ: r.spq, 'Order LINE': r.orderLine, 'Shipment Mode': r.shipmentModeNorm, 'PLTS QTY': r.pltsQty,
      'CTN QTY': r.ctnQty, FORWARDER: r.forwarder, 'Collection Date': r.collectionDate, 'Goods Collected': r.goodsCollectedNorm,
      'Staged Location': r.stagedLocation, 'Order Status PGI': r.orderStatusPgiNorm, 'Declaration Form (K2)': r.declarationK2,
      Remarks: r.outboundRemarks, DOCUMENT: r.document,
    })));
    XLSX.utils.book_append_sheet(wb, wsOut, 'Outbound');

    // VAS sheet
    const wsVas = XLSX.utils.json_to_sheet(vasRecords.map((r) => ({
      'SHIPMENT / DN': r.shipmentId, PARTY: r.party, 'PALLET TYPE': r.palletType, PLTS: r.plts, CTNS: r.ctgs,
      'L (cm)': r.dimsL, 'W (cm)': r.dimsW, 'H (cm)': r.dimsH, 'Footprint (m²)': r.footprintM2, 'CBM / Pallet': r.cbmPerPallet,
      'Total CBM': r.totalCbm, 'CTN/PLT': r.ctnPerPlt, 'Gross Weight (kg)': r.grossWeight, 'VAS Activity': r.vasActivity,
      'VAS Status': r.vasStatus, 'Staged / Status': r.stagedLocation, SECTION: r.section.toUpperCase(),
    })));
    XLSX.utils.book_append_sheet(wb, wsVas, 'VAS');

    // Summary sheet
    const summaryData = [
      ['JABIL WAREHOUSE OPERATIONS — SUMMARY', period],
      [''],
      ['Inbound — Shipments', ik.shipments], ['Inbound — OPEN', ik.open], ['Inbound — CLOSED', ik.closed],
      ['Inbound — Pending Sorting', ik.pendingSorting], ['Inbound — Total Plts', ik.totalPlts], ['Inbound — Total Ctns', ik.totalCtgs],
      ['Inbound — Total Qty', ik.totalQty], ['Inbound — Value (RM)', ik.totalValue], ['Inbound — Critical / Remarks', ik.critical],
      [''],
      ['Outbound — Total DNs', ok.dns], ['Outbound — PGI Closed', ok.pgiClosed], ['Outbound — PGI Pending', ok.pgiPending],
      ['Outbound — Critical SPQ/DNL', ok.critical], ['Outbound — PLTS QTY', ok.totalPlts], ['Outbound — CTN QTY', ok.totalCtgs],
      ['Outbound — Goods Collected', ok.collected], ['Outbound — Uncollected', ok.uncollected],
      [''],
      ['VAS — Total Pallets (In+Out)', palletTotals.inPlts + palletTotals.outPlts],
      ['VAS — Total Cartons', palletTotals.inCtgs + palletTotals.outCtgs],
      ['VAS — Total CBM', totalVasCbm.toFixed(2)],
      ['VAS — Completed', vasCompleted], ['VAS — Records', vasRecords.length],
    ].map((r) => ({ A: r[0], B: r[1] }));
    const wsSum = XLSX.utils.json_to_sheet(summaryData, { header: ['Metric', 'Value'], skipHeader: false });
    XLSX.utils.book_append_sheet(wb, wsSum, 'Summary');

    // Alerts sheet
    const wsAlerts = XLSX.utils.json_to_sheet(alerts.map((a) => ({ Severity: a.severity, Title: a.title, Detail: a.text, Time: a.time })));
    XLSX.utils.book_append_sheet(wb, wsAlerts, 'Alerts');

    XLSX.writeFile(wb, `jabil-summary-${period.replace(/\s+/g, '-').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const exportCsvOnly = (kind) => {
    const rows = kind === 'inbound' ? inbound : kind === 'outbound' ? outbound : vasRecords;
    const ws = XLSX.utils.json_to_sheet(rows.map((r) => kind === 'vas' ? {
      'SHIPMENT / DN': r.shipmentId, PARTY: r.party, 'PALLET TYPE': r.palletType, PLTS: r.plts, CTNS: r.ctgs,
      'L×W×H': `${r.dimsL}×${r.dimsW}×${r.dimsH}`, 'CBM / Pallet': r.cbmPerPallet, 'Total CBM': r.totalCbm,
      'Gross Weight (kg)': r.grossWeight, 'VAS Activity': r.vasActivity, 'VAS Status': r.vasStatus,
    } : r));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, kind);
    XLSX.writeFile(wb, `${kind}-report-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div>
      <SectionHeader
        title="Reports — Nov–Dec 2026 Summary"
        subtitle={`${inbound.length} inbound · ${outbound.length} outbound · ${vasRecords.length} VAS pallet records · ${alerts.length} active exceptions`}
        actions={
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={() => window.print()}>
              <Printer size={16} /> Print
            </button>
            <button className="btn-primary" onClick={exportSummary}>
              <Download size={16} /> Export Summary Workbook
            </button>
          </div>
        }
      />

      {/* Period selector */}
      <div className="flex gap-1.5 mb-4">
        {['Nov–Dec 2026', 'Dec 2026', 'Nov 2026', 'Last 30 days'].map((p) => (
          <button key={p} onClick={() => setPeriod(p)} className={`pill ${period === p ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200' : 'border-sky-300/15 bg-navy-800 text-slate-400'}`}>
            {p}
          </button>
        ))}
      </div>

      {/* Summary KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-4">
        <GlowCard variant="cyan" className="p-4" title="Inbound" titleIcon={Truck}>
          <p className="text-3xl font-black text-slate-100 tnum">{ik.shipments}</p>
          <p className="text-[11px] text-slate-500 mt-1">
            <span className="text-emerald-300 font-bold tnum">{ik.closed} closed</span> · <span className="text-amber-300 tnum">{ik.open} open</span> · <span className="text-orange-300 tnum">{ik.pendingSorting} pending sorting</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tnum">{ik.totalPlts} PLTS · {ik.totalCtgs} CTNS · RM {ik.totalValue.toLocaleString()}</p>
        </GlowCard>
        <GlowCard variant="amber" className="p-4" title="Outbound" titleIcon={ShippingTruck}>
          <p className="text-3xl font-black text-slate-100 tnum">{ok.dns}</p>
          <p className="text-[11px] text-slate-500 mt-1">
            <span className="text-emerald-300 font-bold tnum">{ok.pgiClosed} PGI closed</span> · <span className="text-amber-300 tnum">{ok.pgiPending} pending</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tnum">{ok.totalPlts} PLTS · {ok.totalCtgs} CTNS · {ok.critical} critical</p>
        </GlowCard>
        <GlowCard variant="violet" className="p-4" title="VAS" titleIcon={Cog}>
          <p className="text-3xl font-black text-slate-100 tnum">{vasCompleted}<span className="text-base text-slate-500"> / {vasRecords.length}</span></p>
          <p className="text-[11px] text-slate-500 mt-1">Pallet records complete</p>
          <p className="text-[11px] text-slate-500 mt-1 tnum">{totalVasCbm.toFixed(2)} CBM total volume</p>
        </GlowCard>
        <GlowCard variant="cyan" className="p-4" title="Pallet Volume" titleIcon={Boxes}>
          <p className="text-3xl font-black text-cyan-300 tnum">{(palletTotals.inPlts + palletTotals.outPlts).toLocaleString()}</p>
          <p className="text-[11px] text-slate-500 mt-1">Total PLTS In + Out</p>
          <p className="text-[11px] text-slate-500 mt-1 tnum">{(palletTotals.inCtgs + palletTotals.outCtgs).toLocaleString()} CTNS</p>
        </GlowCard>
        <GlowCard variant="red" className="p-4" title="Exceptions" titleIcon={AlertTriangle}>
          <p className="text-3xl font-black text-red-300 tnum">{alerts.length}</p>
          <p className="text-[11px] text-slate-500 mt-1">Active alerts & exceptions</p>
        </GlowCard>
        <GlowCard variant="emerald" className="p-4" title="Completion" titleIcon={CheckCircle}>
          <p className="text-3xl font-black text-emerald-300 tnum">{Math.round(((ik.closed + ok.pgiClosed) / Math.max(1, ik.shipments + ok.dns)) * 100)}%</p>
          <p className="text-[11px] text-slate-500 mt-1">Inbound closed + Outbound PGI</p>
        </GlowCard>
      </div>

      {/* Export shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <GlowCard variant="cyan" className="p-5" title="Inbound Export" titleIcon={Truck}>
          <p className="text-sm text-slate-400 leading-relaxed mb-4">
            Full Inbound Tracker export with all columns: supplier, PO, shipment, waybill, FCL/LCL, plts/ctns, value, ETA/arrival/received/closing.
          </p>
          <button className="btn-primary" onClick={() => exportCsvOnly('inbound')}><Download size={16} /> Export Inbound.xlsx</button>
        </GlowCard>
        <GlowCard variant="amber" className="p-5" title="Outbound Export" titleIcon={ShippingTruck}>
          <p className="text-sm text-slate-400 leading-relaxed mb-4">
            Full Outbound Tracker export: DN, wave, mode Land/Air/Sea, PLTS/CTN, forwarder, collection, K2, PGI status, critical flag.
          </p>
          <button className="btn-primary" onClick={() => exportCsvOnly('outbound')}><Download size={16} /> Export Outbound.xlsx</button>
        </GlowCard>
        <GlowCard variant="violet" className="p-5" title="VAS Pallet Export" titleIcon={Boxes}>
          <p className="text-sm text-slate-400 leading-relaxed mb-4">
            Pallet dimensions, footprint, CBM, weight, VAS activity & status. Includes every edited/added profile record.
          </p>
          <button className="btn-primary" onClick={() => exportCsvOnly('vas')}><Download size={16} /> Export VAS.xlsx</button>
        </GlowCard>
      </div>

      {/* Alerts table */}
      <GlowCard variant="red" className="p-0 overflow-hidden" title="Live Exceptions (Auto-generated)" titleIcon={AlertTriangle}>
        <div className="max-h-[420px] overflow-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr><th className="th">Severity</th><th className="th">Title</th><th className="th">Detail</th><th className="th">Time</th></tr>
            </thead>
            <tbody className="divide-y divide-sky-300/5">
              {alerts.map((a) => (
                <tr key={a.id} className="hover:bg-sky-300/5 transition">
                  <td className="td border-t border-sky-300/5">
                    <span className={`pill font-bold ${a.severity === 'high' ? 'border-red-500/30 bg-red-500/10 text-red-300' : a.severity === 'medium' ? 'border-amber-500/30 bg-amber-500/10 text-amber-300' : 'border-sky-300/15 bg-navy-800 text-slate-300'}`}>
                      {a.severity.toUpperCase()}
                    </span>
                  </td>
                  <td className="td border-t border-sky-300/5 font-semibold text-slate-100">{a.title}</td>
                  <td className="td border-t border-sky-300/5 text-slate-300">{a.text}</td>
                  <td className="td border-t border-sky-300/5 font-mono text-slate-500">{a.time}</td>
                </tr>
              ))}
              {alerts.length === 0 && <tr><td colSpan={4} className="td text-center text-slate-500 py-10">No exceptions.</td></tr>}
            </tbody>
          </table>
        </div>
      </GlowCard>

      <GlowCard variant="cyan" className="p-5 mt-4" title="Pallet Dimension Standards" titleIcon={Boxes}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {Object.entries(PALLET_DEFAULTS).map(([name, d]) => (
            <div key={name} className="rounded-xl border border-sky-300/10 bg-navy-800/60 p-3">
              <p className="text-sm font-bold text-slate-100 mb-1">{name}</p>
              <p className="text-[12px] text-slate-400 font-mono tnum">{d.l} × {d.w} × {d.h} cm</p>
              <p className="text-[12px] text-slate-500 tnum">
                Footprint {((d.l * d.w) / 10000).toFixed(2)} m² · CBM/Pallet {((d.l * d.w * d.h) / 1e6).toFixed(3)} · Max {d.maxWeight} kg · {d.stackable ? 'Stackable' : 'Non-stackable'}
              </p>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-600 mt-3">CBM = L×W×H (cm) ÷ 1,000,000 · Footprint = L×W ÷ 10,000 · Enter mm in the VAS calculator and it converts automatically (×0.1 → cm).</p>
      </GlowCard>
    </div>
  );
}
