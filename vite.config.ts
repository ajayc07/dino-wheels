import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Relative base: the same build works on GitHub Pages and inside the Android app.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1600 },
  plugins: [VitePWA({
    registerType: 'autoUpdate',
    injectRegister: false, // src/main.ts registers it, on the web only
    workbox: { skipWaiting: true, clientsClaim: true },
    includeAssets: ['icons/*.png'],
    manifest: {
      name: 'Dino Wheels', short_name: 'Dino Wheels', display: 'fullscreen', orientation: 'landscape',
      background_color: '#123a5c', theme_color: '#123a5c',
      icons: [
        { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }
      ]
    }
  })]
});
