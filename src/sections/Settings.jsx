import { useRef, useState } from 'react';
import { Upload, FileSpreadsheet, RefreshCw, Download, Trash2, Info, Database, CheckCircle } from 'lucide-react';
import { GlowCard, SectionHeader } from '../components/ui.jsx';
import { readSheetFromFile, parseRows, saveStore, clearStore, STORAGE_PREFIX, parseHotboardRows } from '../lib/excel.js';
import { buildDemoDataset, PALLET_DEFAULTS } from '../lib/demo.js';

export default function Settings({ onRestore, onDirectChange }) {
  const inboundInput = useRef(null);
  const outboundInput = useRef(null);
  const hotboardInput = useRef(null);
  const [ msg, setMsg ] = useState('');
  const [ err, setErr ] = useState('');

  const handleInboundUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const { sheet, headers, rows } = await readSheetFromFile(file);
      const parsed = parseRows(rows, 'inbound');
      // persist
      localStorage.setItem(`${STORAGE_PREFIX}:inbound`, JSON.stringify(parsed));
      setMsg(`Inbound loaded: ${parsed.length} rows from sheet "${sheet}" (${headers.length} columns).`);
      setErr('');
      onDirectChange && onDirectChange('inbound', parsed);
      onRestore && onRestore();
    } catch (e) {
      setErr(e.message || 'Failed to parse Inbound file.');
    }
  };

  const handleOutboundUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const { sheet, headers, rows } = await readSheetFromFile(file);
      const parsed = parseRows(rows, 'outbound');
      localStorage.setItem(`${STORAGE_PREFIX}:outbound`, JSON.stringify(parsed));
      setMsg(`Outbound loaded: ${parsed.length} rows from sheet "${sheet}" (${headers.length} columns).`);
      setErr('');
      onDirectChange && onDirectChange('outbound', parsed);
      onRestore && onRestore();
    } catch (e) {
      setErr(e.message || 'Failed to parse Outbound file.');
    }
  };

  const handleHotboardUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const { default: XLSX } = await import('xlsx');
      const buf = await file.arrayBuffer();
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
      const headers = raw[headerRowIdx].map((h) => String(h || '').trim());
      const rows = raw.slice(headerRowIdx + 1)
        .filter((r) => r.some((c) => c !== '' && c != null))
        .map((r) => {
          const o = {};
          headers.forEach((h, i) => { o[h] = r[i] !== undefined ? r[i] : ''; });
          return o;
        });

      const parsed = parseHotboardRows(rows);
      localStorage.setItem(`${STORAGE_PREFIX}:hotboard`, JSON.stringify(parsed));
      setMsg(`Hotboard loaded: ${parsed.length} rows from sheet "${sheetName}" (${headers.length} columns).`);
      setErr('');
      onDirectChange && onDirectChange('hotboard', parsed);
      onRestore && onRestore();
    } catch (e) {
      setErr(e.message || 'Failed to parse Hotboard file.');
    }
  };

  const useDemo = () => {
    const { inbound, outbound } = buildDemoDataset();
    saveStore('inbound', inbound);
    saveStore('outbound', outbound);
    setMsg(`Demo dataset loaded (exact Nov–Dec 2026 schemas). ${inbound.length} inbound, ${outbound.length} outbound.`);
    setErr('');
    onRestore && onRestore();
  };

  const resetAll = () => {
    clearStore('inbound');
    clearStore('outbound');
    clearStore('hotboard');
    setMsg('');
    setErr('');
    onRestore && onRestore();
  };

  const reloadBundled = async () => {
    setErr(''); setMsg('');
    try {
      const [inRes, outRes, hbRes] = await Promise.all([
        fetch('/data/inbound.xlsx').then((r) => r.ok ? r.arrayBuffer() : null),
        fetch('/data/outbound.xlsx').then((r) => r.ok ? r.arrayBuffer() : null),
        fetch('/data/hotboard.xlsx').then((r) => r.ok ? r.arrayBuffer() : null),
      ]);
      if (!inRes && !outRes && !hbRes) {
        setErr('No bundled files found at /data/inbound.xlsx, /data/outbound.xlsx, or /data/hotboard.xlsx. Copy your trackers there (see README) or upload below.');
        return;
      }
      const doParse = async (buf, section) => {
        const { default: XLSX } = await import('xlsx');
        const wb = XLSX.read(buf, { type: 'array', cellDates: true });
        const sheet = wb.SheetNames.includes('in') ? 'in' : (wb.SheetNames.includes('DEC') ? 'DEC' : wb.SheetNames[0]);
        const ws = wb.Sheets[sheet];
        const raw = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
        let hi = 0;
        for (let i = 0; i < Math.min(12, raw.length); i++) {
          if ((raw[i] || []).filter((c) => c !== '' && c != null).length >= 3) { hi = i; break; }
        }
        const headers = raw[hi].map((h) => String(h || '').trim());
        const rows = raw.slice(hi + 1).filter((r) => r.some((c) => c !== '' && c != null)).map((r) => {
          const o = {}; headers.forEach((h, i) => { o[h] = r[i] !== undefined ? r[i] : ''; }); return o;
        });
        const parsed = section === 'hotboard' ? parseHotboardRows(rows) : parseRows(rows, section);
        saveStore(section, parsed);
        return parsed.length;
      };
      const parts = [];
      if (inRes) parts.push(`Inbound: ${await doParse(inRes, 'inbound')} rows`);
      if (outRes) parts.push(`Outbound: ${await doParse(outRes, 'outbound')} rows`);
      if (hbRes) parts.push(`Hotboard: ${await doParse(hbRes, 'hotboard')} rows`);
      setMsg(`Reloaded bundled files — ${parts.join(' · ')}.`);
      onRestore && onRestore();
    } catch (e) {
      setErr(String(e.message || e));
    }
  };

  const clearPersisted = () => {
    clearStore('inbound'); clearStore('outbound');
    setMsg('Persisted data cleared. Reload to get bundled files or demo.');
    setErr('');
    onRestore && onRestore();
  };

  return (
    <div>
      <SectionHeader
        title="Settings — Data Sources & Persistence"
        subtitle="Upload the live Excel trackers, reload bundled files, or reset. Uploads are saved to browser storage so refreshes keep your edits."
        actions={
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={reloadBundled}>
              <RefreshCw size={16} /> Reload bundled files
            </button>
            <button className="btn-ghost" onClick={useDemo}>
              <Database size={16} /> Use demo data
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <GlowCard variant="cyan" className="p-5" title="Inbound Tracker" titleIcon={FileSpreadsheet}>
          <p className="text-sm text-slate-400 leading-relaxed mb-3">
            File: <code className="font-mono text-cyan-200 text-xs">2026 Dec- Jabil Inbound Shipment Tracker -DEC.xlsx</code><br />
            Sheet: <code className="font-mono text-cyan-200 text-xs">in</code> · Header row 3 (auto-detected in first 12 rows)
          </p>
          <input ref={inboundInput} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleInboundUpload} />
          <button className="btn-primary" onClick={() => inboundInput.current?.click()}>
            <Upload size={16} /> Upload Inbound .xlsx
          </button>
          <p className="text-[11px] text-slate-600 mt-3">Parsed in-browser via SheetJS. Empty/NaN cells show as “—”, never crash.</p>
        </GlowCard>

        <GlowCard variant="amber" className="p-5" title="Outbound Tracker" titleIcon={FileSpreadsheet}>
          <p className="text-sm text-slate-400 leading-relaxed mb-3">
            File: <code className="font-mono text-cyan-200 text-xs">JABIL_Outbound_Tracker_NOV &amp; DEC 2026.xlsx</code><br />
            Sheet: <code className="font-mono text-cyan-200 text-xs">in</code> · Header auto-detected
          </p>
          <input ref={outboundInput} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleOutboundUpload} />
          <button className="btn-primary" onClick={() => outboundInput.current?.click()}>
            <Upload size={16} /> Upload Outbound .xlsx
          </button>
          <p className="text-[11px] text-slate-600 mt-3">Mode normalised to LAND / AIR / SEA (OCEAN → SEA). PGI closed vs pending auto-flagged.</p>
        </GlowCard>

        <GlowCard variant="purple" className="p-5" title="Hotboard Tracker (IMAC & Hotboard)" titleIcon={FileSpreadsheet}>
          <p className="text-sm text-slate-400 leading-relaxed mb-3">
            File: <code className="font-mono text-cyan-200 text-xs">Hotboard tracker.xlsx</code><br />
            Sheet: <code className="font-mono text-cyan-200 text-xs">DEC</code> · Header auto-detected
          </p>
          <input ref={hotboardInput} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleHotboardUpload} />
          <button className="btn-primary" onClick={() => hotboardInput.current?.click()}>
            <Upload size={16} /> Upload Hotboard .xlsx
          </button>
          <p className="text-[11px] text-slate-600 mt-3">IMAC (Onsemi/Murata/Yageo) auto-classified. Auto-refreshes every 30s from bundled file.</p>
        </GlowCard>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 mb-4 text-sm text-emerald-200 flex items-center gap-2">
          <CheckCircle size={16} className="shrink-0" /> {msg}
        </div>
      )}
      {err && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 mb-4 text-sm text-red-200">
          {err}
        </div>
      )}

      <GlowCard variant="cyan" className="p-5 mb-4" title="How to make the Excel files the live default" titleIcon={Info}>
        <ol className="list-decimal pl-5 space-y-2 text-sm text-slate-300 leading-relaxed">
          <li>Copy your three trackers into <code className="font-mono text-cyan-200">public\data\inbound.xlsx</code>, <code className="font-mono text-cyan-200">public\data\outbound.xlsx</code>, and <code className="font-mono text-cyan-200">public\data\hotboard.xlsx</code> (PowerShell commands in the README).</li>
          <li>Click <strong className="text-slate-100">Reload bundled files</strong> above (or just restart <code className="font-mono">npm run dev</code>).</li>
          <li>The app parses sheets <code className="font-mono text-cyan-200">in</code> and <code className="font-mono text-cyan-200">DEC</code>, maps every column to the exact schema, and persists rows in browser storage — new uploads/edits are never lost on refresh.</li>
          <li>Hotboard auto-refreshes from <code className="font-mono text-cyan-200">/data/hotboard.xlsx</code> every 30 seconds.</li>
          <li>Use <strong className="text-slate-100">Export Excel</strong> buttons in Inbound / Outbound / VAS / Reports / Hotboard to download the current (filtered) data back as .xlsx.</li>
        </ol>
      </GlowCard>

      <GlowCard variant="red" className="p-5" title="Danger Zone" titleIcon={Trash2}>
        <div className="flex flex-col sm:flex-row gap-3">
          <button className="btn-ghost border-red-500/30 text-red-300" onClick={clearPersisted}>
            <Trash2 size={16} /> Clear persisted uploads/edits
          </button>
          <button className="btn-ghost" onClick={resetAll}>
            Reset to bundled / demo defaults
          </button>
        </div>
        <p className="text-[11px] text-slate-600 mt-3">Clearing removes the browser-storage copies only. Bundled <code className="font-mono">public\data\</code> files and the demo seed remain untouched.</p>
      </GlowCard>

      {/* Pallet standards reference */}
      <GlowCard variant="cyan" className="p-5 mt-4" title="Pallet Standards (used in VAS & Reports)" titleIcon={Info}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {Object.entries(PALLET_DEFAULTS).map(([name, d]) => (
            <div key={name} className="rounded-xl border border-sky-300/10 bg-navy-800/60 p-3">
              <p className="text-sm font-bold text-slate-100 mb-1">{name}</p>
              <p className="text-[12px] text-slate-400 font-mono tnum">{d.l} × {d.w} × {d.h} cm</p>
              <p className="text-[12px] text-slate-500 tnum">Footprint {((d.l * d.w) / 10000).toFixed(2)} m² · CBM/Pallet {((d.l * d.w * d.h) / 1e6).toFixed(3)} · Max {d.maxWeight} kg · {d.stackable ? 'Stackable' : 'Non-stackable'}</p>
            </div>
          ))}
        </div>
      </GlowCard>
    </div>
  );
}
