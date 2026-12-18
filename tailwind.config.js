/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#04081a',
          900: '#060d1f',
          850: '#08122c',
          800: '#0c1936',
          700: '#11244d',
          600: '#1b3a6b',
        },
        glow: {
          cyan: '#22d3ee',
          teal: '#2dd4bf',
          amber: '#f59e0b',
          emerald: '#10b981',
          violet: '#a855f7',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Consolas', 'monospace'],
      },
      boxShadow: {
        card: '0 10px 30px rgba(0,0,0,.45), inset 0 1px 0 rgba(148,197,255,.08)',
        glowCyan: '0 0 0 1px rgba(34,211,238,.35), 0 0 22px rgba(34,211,238,.18)',
        glowAmber: '0 0 0 1px rgba(245,158,11,.35), 0 0 22px rgba(245,158,11,.15)',
        glowEmerald: '0 0 0 1px rgba(16,185,129,.35), 0 0 22px rgba(16,185,129,.15)',
        glowViolet: '0 0 0 1px rgba(168,85,247,.35), 0 0 22px rgba(168,85,247,.15)',
        glowRed: '0 0 0 1px rgba(248,113,113,.4), 0 0 22px rgba(248,113,113,.18)',
      },
    },
  },
  plugins: [],
};
