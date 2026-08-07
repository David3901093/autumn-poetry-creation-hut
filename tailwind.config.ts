import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // ── 字体（新增 serif / mono）─────────────────────────
      fontFamily: {
        sans:  ['var(--font-sans)'],
        serif: ['var(--font-serif)'],
        mono:  ['var(--font-mono)'],
      },

      // ── 颜色（完全兼容现有 + 扩展）──────────────────────
      colors: {
        bg: {
          base:    'var(--bg-base)',
          surface: 'var(--bg-surface)',
          elevated:'var(--bg-elevated)',
          hover:   'var(--bg-hover)',
        },
        text: {
          primary:   'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted:     'var(--text-muted)',
        },
        accent: {
          DEFAULT: 'var(--accent)',
          hover:   'var(--accent-hover)',
          muted:   'var(--accent-muted)',
          soft:    'var(--accent-soft)',
        },
        border: {
          DEFAULT: 'var(--border)',
          hover:   'var(--border-hover)',
          subtle:  'var(--border-subtle)',
        },
        success: 'var(--success)',
        warning: 'var(--warning)',
        error:   'var(--error)',
        info:    'var(--info)',
      },

      // ── 阴影（按 theme 自动调）────────────────────────────
      boxShadow: {
        'theme-sm': 'var(--shadow-sm)',
        'theme-md': 'var(--shadow-md)',
        'theme-lg': 'var(--shadow-lg)',
        // v0.2 立体地基：浮起阴影（色调随主题）+ 发光
        'float-sm': 'var(--shadow-float-sm)',
        'float-md': 'var(--shadow-float-md)',
        'float-lg': 'var(--shadow-float-lg)',
        'glow': 'var(--shadow-glow)',
      },

      // ── v0.2 渐变与花纹（按 theme 自动调）────────────────
      backgroundImage: {
        'grad-accent': 'var(--grad-accent)',
        'grad-surface': 'var(--grad-surface)',
        'grad-depth': 'var(--grad-depth)',
        'pattern-bamboo': 'var(--pattern-bamboo)',
      },
    },
  },
  plugins: [],
} satisfies Config
