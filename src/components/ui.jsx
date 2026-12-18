import {
  AlertCircle, AlertTriangle, Info, Clock, Copy, Download, FileText, Plus,
  RefreshCw, Share2, Trash2, Edit2, Eye, MoreHorizontal,
} from 'lucide-react';
import { badgeProps } from '../lib/utils.js';

export const Btn = ({ children, variant = 'primary', className = '', disabled, onClick, ...props }) => {
  const base = variant === 'primary' ? 'btn-primary' : 'btn-ghost';
  return (
    <button className={`${base} ${className}`} disabled={disabled} onClick={onClick} {...props}>
      {children}
    </button>
  );
};

export const StatCard = ({ title, value, sub, variant = 'cyan', icon: Icon, trend }) => {
  const ring = { cyan: 'text-cyan-400', emerald: 'text-emerald-400', amber: 'text-amber-400', violet: 'text-violet-400', red: 'text-red-400' }[variant] || 'text-cyan-400';
  return (
    <div className="rounded-3xl border border-sky-300/10 bg-gradient-to-b from-navy-700/60 to-navy-800/80 shadow-card p-5">
      <div className="flex justify-between items-start mb-2">
        <div className="flex -space-x-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="w-8 h-8 rounded-full border border-sky-300/10 bg-navy-900/60" />
          ))}
        </div>
        <div className="w-8 h-8 rounded-full border border-sky-300/10 bg-navy-900/60 flex items-center justify-center">
          <Icon size={16} className={ring} />
        </div>
      </div>
      <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300/70 mb-1">{title}</p>
      <div className="flex items-end gap-1 mb-1">
        <span className="text-3xl font-black text-slate-100 tnum">{value}</span>
        {trend && <span className="text-xs font-semibold text-emerald-400">{trend}</span>}
      </div>
      <p className="text-[12px] text-slate-500 leading-none">{sub}</p>
    </div>
  );
};

export const GlowCard = ({ children, variant = 'cyan', className = '', title, titleIcon: TitleIcon, actions }) => {
  const ring = {
    cyan: 'shadow-glowCyan border-cyan-400/20',
    emerald: 'shadow-glowEmerald border-emerald-400/20',
    amber: 'shadow-glowAmber border-amber-400/20',
    violet: 'shadow-glowViolet border-violet-400/20',
    red: 'shadow-glowRed border-red-400/30',
  }[variant] || 'shadow-glowCyan border-cyan-400/20';
  return (
    <section className={`card ${ring} ${className}`}>
      {title && (
        <div className="flex items-center gap-2 mb-4 border-b border-sky-300/10 pb-2">
          {TitleIcon && <TitleIcon size={17} className="text-sky-300/60" />}
          <h3 className="text-sm font-bold text-slate-200 tracking-tight">{title}</h3>
          {actions}
        </div>
      )}
      <div className="pt-1">{children}</div>
    </section>
  );
};

export const StatusBadge = ({ value, size = 'sm' }) => {
  const p = badgeProps(value);
  const sz = size === 'lg' ? 'px-3 py-1.5 text-sm' : 'px-2.5 py-0.5 text-[11px]';
  return (
    <span className={`pill ${p.border} ${p.bg} ${p.color} ${sz}`}>{p.label}</span>
  );
};

export const SectionHeader = ({ title, subtitle, actions }) => (
  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-6">
    <div>
      <h2 className="text-xl font-bold text-slate-100 tracking-tight">{title}</h2>
      {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
    </div>
    <div className="flex items-center gap-2">{actions}</div>
  </div>
);

export const Table = ({ columns, rows, rowKey = 'id', onRowClick, className = '' }) => (
  <div className={`rounded-xl border border-sky-300/10 bg-navy-800/60 shadow-card overflow-hidden ${className}`}>
    <table className="w-full text-left border-collapse">
      <thead>
        <tr>
          {columns.map((col) => (
            <th key={col.key} className="th">{col.label}</th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-sky-300/5">
        {rows.map((row) => (
          <tr
            key={row[rowKey] || row.id}
            className="hover:bg-sky-300/5 transition cursor-pointer"
            onClick={() => onRowClick && onRowClick(row)}
          >
            {columns.map((col) => {
              const val = col.render ? col.render(row) : row[col.key];
              return (
                <td key={col.key} className={`td border-t border-sky-300/5 ${col.className || ''}`}>
                  {val}
                </td>
              );
            })}
          </tr>
        ))}
        {rows.length === 0 && (
          <tr>
            <td colSpan={columns.length} className="td text-center text-slate-500 py-8">
              No records found
            </td>
          </tr>
        )}
      </tbody>
    </table>
  </div>
);

export const EmptyState = ({ title, description, action, actionLabel }) => (
  <div className="flex flex-col items-center justify-center py-20 text-center">
    <div className="w-16 h-16 rounded-full border border-sky-300/10 bg-navy-900/60 flex items-center justify-center mb-4">
      <AlertCircle size={28} className="text-slate-600" />
    </div>
    <h3 className="text-lg font-bold text-slate-200 mb-2">{title}</h3>
    <p className="text-slate-500 max-w-xs mb-6">{description}</p>
    {action && (
      <Btn onClick={action} variant="primary">{actionLabel || 'Load demo data'}</Btn>
    )}
  </div>
);

export const DateTimeBadge = ({ label, value, size = 'sm' }) => {
  const d = value ? new Date(value) : null;
  const text = d && !isNaN(d.getTime()) ? d.toLocaleString() : '—';
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300/60">{label}</span>
      <span className={`text-${size === 'lg' ? 'sm' : 'xs'} font-mono text-slate-300`}>{text}</span>
    </div>
  );
};
