import {
  normaliseStatus, normaliseCritical, normaliseMode, normaliseYesNo,
  normalisePgi, num, clean, daysDiff,
} from './excel.js';

export const badgeProps = (v) => {
  const s = clean(v).toUpperCase();
  switch (s) {
    case 'CLOSED': case 'CLOSE': return { color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', label: 'CLOSED' };
    case 'OPEN': return { color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/30', label: 'OPEN' };
    case 'PENDING SORTING': return { color: 'text-orange-400', bg: 'bg-orange-500/10', border: 'border-orange-500/30', label: 'PENDING SORTING' };
    case 'CRITICAL': return { color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/30', label: 'CRITICAL' };
    case 'PENDING': return { color: 'text-amber-300', bg: 'bg-amber-500/10', border: 'border-amber-500/30', label: 'PENDING' };
    default: return { color: 'text-slate-400', bg: 'bg-slate-700/40', border: 'border-slate-700/40', label: s || '—' };
  }
};

export const kpiCard = (title, value, sub, variant = 'cyan', icon = null) => ({ title, value, sub, variant, icon });

export const inboundKpis = (rows) => {
  const open = rows.filter((r) => r.status === 'OPEN').length;
  const closed = rows.filter((r) => r.status === 'CLOSED').length;
  const pending = rows.filter((r) => r.remark === 'PENDING SORTING').length;
  const totalPlts = rows.reduce((s, r) => s + num(r.totalPlts), 0);
  const totalCtgs = rows.reduce((s, r) => s + num(r.totalCtgs), 0);
  const totalQty = rows.reduce((s, r) => s + num(r.qty), 0);
  const totalValue = rows.reduce((s, r) => s + num(r.valueRm), 0);
  const critical = rows.filter((r) => r.critical === 'CRITICAL' || (r.additionalRemarks && (r.additionalRemarks.toUpperCase().includes('CRITICAL') || r.additionalRemarks.toUpperCase().includes('HOLD'))));
  return {
    shipments: rows.length, open, closed, pendingSorting: pending,
    totalPlts, totalCtgs, totalQty, totalValue: Math.round(totalValue), critical,
  };
};

export const outboundKpis = (rows) => {
  const pgiClosed = rows.filter((r) => r.orderStatusPgiNorm === 'CLOSED').length;
  const pgiPending = rows.filter((r) => r.orderStatusPgiNorm !== 'CLOSED').length;
  const critical = rows.filter((r) => r.critical === 'CRITICAL').length;
  const totalPlts = rows.reduce((s, r) => s + num(r.pltsQty), 0);
  const totalCtgs = rows.reduce((s, r) => s + num(r.ctnQty), 0);
  const collected = rows.filter((r) => r.goodsCollectedNorm === 'Yes').length;
  const uncollected = rows.length - collected;
  return { dns: rows.length, pgiClosed, pgiPending, critical, totalPlts, totalCtgs, collected, uncollected };
};

export const generateAlerts = (inbound, outbound) => {
  const alerts = [];
  inbound.forEach((r) => {
    if (r.status === 'OPEN' && r.remark === 'PENDING SORTING') {
      alerts.push({ id: `alert-ib-${r.id}`, time: '2m', severity: 'high', title: 'Inbound Delayed', text: `${r.shipmentId} — ${r.supplier} pending sorting (${r.outstandingDaysNum} days outstanding)` });
    }
    if (r.additionalRemarks && /PO not in WMS|SPQ|Customs hold/i.test(r.additionalRemarks)) {
      alerts.push({ id: `alert-ib2-${r.id}`, time: '18m', severity: 'medium', title: 'Exception Remark', text: `${r.shipmentId}: ${r.additionalRemarks}` });
    }
  });
  outbound.forEach((r) => {
    if (r.critical === 'CRITICAL') {
      alerts.push({ id: `alert-ob-${r.id}`, time: '6m', severity: 'high', title: 'Critical Outbound', text: `${r.dnNumber} — ${r.customer} CRITICAL SPQ/DNL` });
    }
    if (r.goodsCollectedNorm === 'No' && r.orderStatusPgiNorm === 'CLOSED') {
      alerts.push({ id: `alert-ob2-${r.id}`, time: '41m', severity: 'medium', title: 'Goods Uncollected', text: `${r.dnNumber} PGI closed but not collected` });
    }
    if (!r.declarationK2) {
      alerts.push({ id: `alert-ob3-${r.id}`, time: '1h', severity: 'low', title: 'Missing K2', text: `${r.dnNumber} missing declaration form` });
    }
  });
  alerts.sort((a, b) => { const o = { high: 0, medium: 1, low: 2 }; return (o[a.severity] || 9) - (o[b.severity] || 9); });
  return alerts.slice(0, 12);
};

export const flowStages = [
  { key: 'inbound', label: 'INBOUND', icon: 'Truck', count: 0, pct: 0 },
  { key: 'putaway', label: 'PUT-AWAY', icon: 'Warehouse', count: 0, pct: 0 },
  { key: 'outbound', label: 'OUTBOUND', icon: 'ShippingTruck', count: 0, pct: 0 },
  { key: 'vas', label: 'VAS', icon: 'Cpu', count: 0, pct: 0 },
];

export const computeFlow = (inbound, outbound) => {
  const stages = [...flowStages];
  stages[0].count = inbound.length;
  stages[0].pct = Math.round((inbound.filter((r) => r.status === 'CLOSED').length / Math.max(inbound.length, 1)) * 100);
  const putAwayBacklog = inbound.filter((r) => r.status === 'OPEN' || r.remark === 'PENDING SORTING').length;
  stages[1].count = putAwayBacklog;
  stages[1].pct = Math.round((putAwayBacklog / Math.max(inbound.length, 1)) * 100);
  stages[2].count = outbound.length;
  stages[2].pct = Math.round((outbound.filter((r) => r.orderStatusPgiNorm === 'CLOSED').length / Math.max(outbound.length, 1)) * 100);
  stages[3].count = outbound.filter((r) => r.vasStatus === 'Complete').length;
  stages[3].pct = Math.round((stages[3].count / Math.max(outbound.length, 1)) * 100);
  return stages;
};
