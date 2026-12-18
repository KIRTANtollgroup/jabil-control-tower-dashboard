import React, { useState, useEffect } from 'react';
import { LayoutDashboard, Inbox, Package, ArrowRightLeft, Database, BarChart3, Settings as SettingsIcon, Search, Clock, FileSpreadsheet } from 'lucide-react';
import { loadStore, saveStore, fmtDate, fmtTime } from './lib/excel.js';
import { buildDemoDataset, palletRecordFrom } from './lib/demo.js';
import { GlowCard, EmptyState } from './components/ui.jsx';

// Sections
import Overview from './sections/Overview.jsx';
import Inbound from './sections/Inbound.jsx';
import Putaway from './sections/Putaway.jsx';
import Outbound from './sections/Outbound.jsx';
import Vas from './sections/Vas.jsx';
import Reports from './sections/Reports.jsx';
import Settings from './sections/Settings.jsx';
import Hotboard from './sections/Hotboard.jsx';

const demo = buildDemoDataset();

export default function App() {
  const [section, setSection] = useState(() => window.location.hash.slice(2) || 'overview');
  const [inbound, setInbound] = useState(() => loadStore('inbound', demo.inbound));
  const [outbound, setOutbound] = useState(() => loadStore('outbound', demo.outbound));
  const [vasRecords, setVasRecords] = useState(() => loadStore('vas', [...demo.inbound, ...demo.outbound].map(palletRecordFrom)));
  const [hotboard, setHotboard] = useState(() => loadStore('hotboard', []));
  const [liveMode, setLiveMode] = useState(true);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleHash = () => setSection(window.location.hash.slice(2) || 'overview');
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  // Load synced data from JSON files on mount
  useEffect(() => {
    const loadSyncData = async () => {
      try {
        const inboundRes = await fetch('/data/inbound-sync.json');
        if (inboundRes.ok) {
          const inboundData = await inboundRes.json();
          if (inboundData.rows && inboundData.rows.length > 0) {
            setInbound(inboundData.rows);
            console.log('[JABIL] Loaded inbound sync:', inboundData.rows.length, 'rows');
          }
        }
      } catch (e) {
        console.log('[JABIL] No inbound sync file, using localStorage/demo');
      }

      try {
        const outboundRes = await fetch('/data/outbound-sync.json');
        if (outboundRes.ok) {
          const outboundData = await outboundRes.json();
          if (outboundData.rows && outboundData.rows.length > 0) {
            setOutbound(outboundData.rows);
            console.log('[JABIL] Loaded outbound sync:', outboundData.rows.length, 'rows');
          }
        }
      } catch (e) {
        console.log('[JABIL] No outbound sync file, using localStorage/demo');
      }
    };

    loadSyncData();
  }, []);

  const navigate = (s) => (window.location.hash = s === 'overview' ? '#/' : '#/' + s);

  const restoreFromStore = () => {
    setInbound(loadStore('inbound', demo.inbound));
    setOutbound(loadStore('outbound', demo.outbound));
    setVasRecords(loadStore('vas', [...demo.inbound, ...demo.outbound].map(palletRecordFrom)));
    setHotboard(loadStore('hotboard', []));
  };

  const loadDemoSection = (s) => {
    const data = s === 'inbound' ? demo.inbound : demo.outbound;
    saveStore(s, data);
    if (s === 'inbound') setInbound(data); else setOutbound(data);
    restoreFromStore();
  };

  const renderSection = () => {
    switch (section) {
      case 'inbound': return <Inbound inbound={inbound} onExport={() => {}} onReload={() => loadDemoSection('inbound')} />;
      case 'putaway': return <Putaway inbound={inbound} />;
      case 'outbound': return <Outbound outbound={outbound} onExport={() => {}} onReload={() => loadDemoSection('outbound')} />;
      case 'vas': return <Vas vasRecords={vasRecords} onExport={() => {}} />;
      case 'reports': return <Reports inbound={inbound} outbound={outbound} vasRecords={vasRecords} />;
      case 'hotboard': return <Hotboard hotboard={hotboard} setHotboard={setHotboard} onExport={() => {}} onReload={() => setHotboard(loadStore('hotboard', []))} />;
      case 'settings': return <Settings onRestore={restoreFromStore} onDirectChange={(s, r) => { if (s === 'inbound') setInbound(r); else if (s === 'outbound') setOutbound(r); else if (s === 'hotboard') setHotboard(r); }} />;
      default: return <Overview inbound={inbound} outbound={outbound} vasRecords={vasRecords} onNavigate={navigate} />;
    }
  };

  const NavItem = ({ id, icon: Icon, label }) => (
    <button
      onClick={() => navigate(id)}
      className={`flex items-center w-full px-6 py-3 transition-colors ${section === id ? 'bg-navy-700 text-cyan-400 border-l-2 border-cyan-400' : 'text-slate-400 hover:bg-navy-800 hover:text-slate-100'}`}
    >
      <Icon size={20} className="mr-3" />
      {label}
    </button>
  );

  return (
    <div className="flex min-h-screen bg-navy-950 text-slate-100 font-sans">
      <aside className="w-64 bg-navy-900 border-r border-navy-800 flex flex-col sticky top-0 h-screen">
        <div className="p-6 border-b border-navy-800">
          <h1 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-teal-400 tracking-tight">JABIL</h1>
        </div>
        <nav className="flex-1 mt-4">
          <NavItem id="overview" icon={LayoutDashboard} label="Overview" />
          <NavItem id="inbound" icon={Inbox} label="Inbound" />
          <NavItem id="putaway" icon={Package} label="Put-away" />
          <NavItem id="outbound" icon={ArrowRightLeft} label="Outbound" />
          <NavItem id="vas" icon={Database} label="VAS" />
          <NavItem id="reports" icon={BarChart3} label="Reports" />
          <NavItem id="hotboard" icon={FileSpreadsheet} label="Hotboard" />
          <NavItem id="settings" icon={SettingsIcon} label="Settings" />
        </nav>
        <div className="p-4 border-t border-navy-800">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-3 text-slate-500" />
            <input type="text" placeholder="Global search..." className="w-full bg-navy-950 border border-navy-800 rounded-lg py-2.5 pl-10 pr-4 focus:outline-none focus:border-cyan-500 text-sm" />
          </div>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto">
        <header className="bg-navy-950/80 backdrop-blur-md border-b border-navy-800 px-8 py-4 flex items-center justify-between z-40 sticky top-0">
          <h2 className="text-lg font-semibold tracking-wide">Warehouse Operations Control Tower</h2>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Clock size={16} />
              {fmtDate(now)} {fmtTime(now)}
            </div>
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => setLiveMode(!liveMode)}>
              <span className={`w-2 h-2 rounded-full ${liveMode ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`}></span>
              <span className="text-xs uppercase font-medium">{liveMode ? 'Live' : 'Paused'}</span>
            </div>
            <div className="flex items-center gap-2 bg-navy-900 px-3 py-1.5 rounded-full border border-navy-800">
              <div className="w-6 h-6 rounded-full bg-cyan-900 flex items-center justify-center text-[10px] font-bold text-cyan-400">CT</div>
              <span className="text-xs">Operator</span>
            </div>
          </div>
        </header>

        <div className="p-8">
          {renderSection()}
        </div>
      </main>
    </div>
  );
}