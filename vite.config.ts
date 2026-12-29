import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.png', 'icon.svg', 'pwa-192x192.png', 'pwa-512x512.png'],
      workbox: {
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024, // 10 MiB limit to allow caching
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest}'],
        // O Farol ATR (iframe estático) nunca deve vir do cache do Service Worker,
        // senão o celular continua rodando uma versão antiga que não sincroniza a base.
        globIgnores: ['farol-atr/**/*.html', 'farol-atr/**/*.json'],
        navigateFallbackDenylist: [/^\/farol-atr\//]
      },
      manifest: {
        id: '/',
        name: 'Agromercantil · Farol ATR',
        short_name: 'Agromercantil',
        description: 'Agromercantil - Soluções Inteligentes para o Agro',
        start_url: '/',
        scope: '/',
        theme_color: '#163f18',
        background_color: '#0c1710',
        display: 'standalone',
        orientation: 'any',
        icons: [
          {
            src: '/farol-atr/fotos/favicon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/farol-atr/fotos/favicon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          }
        ]
      },
      devOptions: {
        enabled: true
      }
    })
  ],
  build: {
    chunkSizeWarningLimit: 3500,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-leaflet': ['leaflet', 'react-leaflet'],
          'vendor-pdf': ['jspdf', 'jspdf-autotable', 'html2canvas', 'dompurify'],
          'vendor-icons': ['lucide-react']
        }
      }
    }
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    }
  }
});
