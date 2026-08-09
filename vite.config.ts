import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      base: '/',
      scope: '/',
      manifest: {
        name: '秋天的怀念文创小助手',
        short_name: '秋天的怀念',
        description: '多文体创作工坊',
        theme_color: '#7BAE7E', // Lu Wei Xi theme color
        background_color: '#F5F8F2',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        lang: 'zh-CN',
        icons: [
          {
            src: '/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [],
        // Main bundle exceeded 2 MiB (pdf.js + mammoth + chunked pipeline),
        // relax to 5 MiB for precise precaching instead of relying solely on runtime cache.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            // Google Fonts
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
    }),
  ],
  base: '/',
  server: {
    port: 1111,
    open: '/',
    proxy: {
      '/bigmodel-proxy': {
        target: 'https://open.bigmodel.cn',
        changeOrigin: true,
        rewrite: (path: string) => path.replace(/^\/bigmodel-proxy/, ''),
        secure: true,
      },
      '/deepseek-proxy': {
        target: 'https://api.deepseek.com',
        changeOrigin: true,
        rewrite: (path: string) => path.replace(/^\/deepseek-proxy/, ''),
        secure: true,
      },
      '/openai-proxy': {
        target: 'https://api.openai.com',
        changeOrigin: true,
        rewrite: (path: string) => path.replace(/^\/openai-proxy/, ''),
        secure: true,
      },
      '/kimi-proxy': {
        target: 'https://api.moonshot.cn',
        changeOrigin: true,
        rewrite: (path: string) => path.replace(/^\/kimi-proxy/, ''),
        secure: true,
      },
      '/claude-proxy': {
        target: 'https://api.anthropic.com',
        changeOrigin: true,
        rewrite: (path: string) => path.replace(/^\/claude-proxy/, ''),
        secure: true,
      },
      '/nvidia-proxy': {
        target: 'https://integrate.api.nvidia.com',
        changeOrigin: true,
        rewrite: (path: string) => path.replace(/^\/nvidia-proxy/, ''),
        secure: true,
      },
      '/doubao-proxy': {
        target: 'https://ark.cn-beijing.volces.com',
        changeOrigin: true,
        rewrite: (path: string) => path.replace(/^\/doubao-proxy/, ''),
        secure: true,
      },
      '/agnes-proxy': {
        target: 'https://apihub.agnes-ai.com',
        changeOrigin: true,
        rewrite: (path: string) => path.replace(/^\/agnes-proxy/, ''),
        secure: true,
      },
      '/x5m5x-proxy': {
        target: 'https://api.x5m5x.com',
        changeOrigin: true,
        rewrite: (path: string) => path.replace(/^\/x5m5x-proxy/, ''),
        secure: true,
        // Resolve OPTIONS preflight 403 from x5m5x nginx path whitelist gap:
        // browsers send OPTIONS before cross-origin POST,
        // return 204 + ACAO directly without forwarding to upstream.
        bypass: (req, res) => {
          if (req.method === 'OPTIONS') {
            res.statusCode = 204;
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
            res.setHeader('Access-Control-Allow-Headers', req.headers['access-control-request-headers'] || 'authorization,content-type');
            res.setHeader('Access-Control-Max-Age', '86400');
            res.end();
            return false; // tell vite not to continue proxying
          }
          return null; // other requests continue through proxy
        },
      },
    },
  },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        // Pin react as an independent vendor chunk (better caching).
        // pdfjs / mammoth / three / jszip are already naturally chunked via dynamic import().
        // Do NOT pin them here with manualChunks — they'd be statically pulled into the main bundle,
        // causing eager first-screen loads instead.
        // Phase 3.5: split large static deps into independent vendor chunks.
        // Benefits: (1) smaller main bundle, faster parsing (2) rarely-changed libs, long-term browser cache.
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-editor': ['@tiptap/react', '@tiptap/starter-kit', '@tiptap/extension-placeholder'],
          'vendor-db': ['dexie'],
          'vendor-d3': ['d3-hierarchy'],
        },
      },
    },
  },
})
