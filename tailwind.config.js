/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Inter"',
          '"Noto Sans TC"',
          '"PingFang TC"',
          '-apple-system',
          'BlinkMacSystemFont',
          'ui-sans-serif',
          'system-ui',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          '"Noto Sans TC"',
          '"PingFang TC"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      colors: {
        report: {
          topbar: '#1F2937',
          canvas: '#EAEAEA',
          tile: '#FFFFFF',
          border: '#D1D5DB',
          borderLight: '#E5E7EB',
          text: '#1F2937',
          muted: '#4B5563',
          subtle: '#6B7280',
          blue: '#118DFF',
          steel: '#12239E',
          slate: '#475569',
          teal: '#0D9488',
          amber: '#D97706',
          crimson: '#C83232',
        },
      },
      borderRadius: {
        rpt: '2px',
      },
      boxShadow: {
        drawer: '-6px 0 24px rgba(17, 24, 39, 0.16)',
      },
    },
  },
  plugins: [],
};
