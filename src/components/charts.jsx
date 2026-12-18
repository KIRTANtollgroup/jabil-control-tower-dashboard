import {
  LineChart, Line, ResponsiveContainer, XAxis, YAxis, CartesianGrid, Tooltip, Legend, BarChart,
  Bar, Pie, PieChart, Cell, Area, AreaChart, RadialBarChart, RadialBar,
} from 'recharts';

const COLORS = ['#22d3ee', '#2dd4bf', '#f59e0b', '#10b981', '#a855f7', '#ef4444'];

export const MiniLine = ({ data, key, height = 70, color = '#22d3ee' }) => (
  <div className="h-24 w-full">
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 8, left: 4 }}>
        <CartesianGrid strokeDasharray="2 2" stroke="#14254a" vertical={false} />
        <XAxis dataKey="t" stroke="#475569" tickFontSize="10" hide />
        <YAxis stroke="#475569" tickFontSize="10" hide domain={['auto', 'auto']} />
        <Tooltip contentStyle={{ background: '#0b1333', border: '1px solid rgba(34,211,238,.35)' }} />
        <Line type="monotone" dataKey={key} stroke={color} strokeWidth={2.5} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  </div>
);

export const ThroughputChart = ({ data }) => (
  <div className="h-[300px] w-full">
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 16, right: 24, bottom: 28, left: 36 }}>
        <CartesianGrid strokeDasharray="2 2" stroke="#14254a" />
        <XAxis dataKey="t" stroke="#475569" tickFontSize="11" />
        <YAxis stroke="#475569" tickFontSize="11" domain={['auto', 'auto']} />
        <Tooltip
          contentStyle={{ background: '#0b1333', border: '1px solid rgba(34,211,238,.35)', color: '#e2e8f0' }}
        />
        <Legend verticalAlign="top" align="right" height={36} fill="#94a3b8" fontSize={12} />
        {['inbound', 'outbound', 'vas', 'putaway'].map((k, i) => (
          <Line key={k} type="monotone" dataKey={k} stroke={COLORS[i]} strokeWidth={2} dot={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  </div>
);

export const StatusRingChart = ({ data, title, width = 200 }) => (
  <div className={`flex flex-col items-center justify-center h-full w-full ${width > 250 ? 'flex-row gap-6' : ''}`}>
    <PieChart width={width > 250 ? 220 : width} height={width > 250 ? 220 : width}>
      <Pie
        data={data}
        dataKey="value"
        nameKey="name"
        cx={width > 250 ? 110 : width / 2}
        cy={width > 250 ? 110 : width / 2}
        innerRadius={62}
        outerRadius={width > 250 ? 90 : Math.min(width, 140) / 2 - 14}
        fill="#888"
        paddingAngle={2}
      >
        {data.map((entry, i) => <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />)}
      </Pie>
    </PieChart>
    {width > 250 && (
      <div className="flex flex-col items-center">
        <h4 className="text-sm font-bold text-slate-100">{title}</h4>
        <p className="text-[10px] text-slate-500">{data.reduce((s, d) => s + d.value, 0)} total</p>
      </div>
    )}
  </div>
);

export const RadialGauge = ({ label, value, max = 100, color = '#22d3ee', size = 140 }) => (
  <div className="flex flex-col items-center justify-center">
    <div className="relative">
      <svg width={size} height={size} viewBox="0 0 36 36" className="rotate-90">
        <circle cx="18" cy="18" r="15.5" fill="none" stroke="#14254a" strokeWidth="3.2" />
        <circle
          cx="18"
          cy="18"
          r="15.5"
          fill="none"
          stroke={color}
          strokeWidth="3.2"
          strokeDasharray={`${(value / max) * 97.3} 97.3`}
          strokeLinecap="round"
          className="transition duration-1000 ease-out"
        />
        <text x="50%" y="50%" dominantBaseline="middle" textAnchor="middle" fill="#e2e8f0" fontSize="13" fontWeight="800" fontFamily="JetBrains Mono, monospace">
          {value}
        </text>
      </svg>
    </div>
    <p className="text-[9px] text-slate-500 font-medium mt-1 tracking-tighter uppercase">{label}</p>
  </div>
);

export const BarChartMini = ({ data, height = 160 }) => (
  <div className="h-full w-full">
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 12, right: 20, bottom: 8, left: 10 }}>
        <CartesianGrid strokeDasharray="2 2" stroke="#14254a" horizontal={false} />
        <XAxis dataKey="name" stroke="#475569" tickFontSize="10" hide axisLine={false} tick={{ margin: 4 }} />
        <YAxis stroke="#475569" tickFontSize="10" hide domain={['dataMin', 'dataMax']} />
        <Tooltip
          contentStyle={{ background: '#0b1333', border: '1px solid rgba(34,211,238,.35)', color: '#e2e8f0' }}
        />
        <Bar dataKey="value" radius={[4, 4, 0, 0]} fill="#22d3ee" />
      </BarChart>
    </ResponsiveContainer>
  </div>
);
