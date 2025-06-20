import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        background: resolve(__dirname, './src/background.js'),
        content: resolve(__dirname, './src/content.js'),
        authScript: resolve(__dirname, './src/auth.js'),
        authPage: resolve(__dirname, './src/auth.html'),
        popup: resolve(__dirname, 'popup/popup.html'), // includes popup.js and popup.css
      },
      output: {
        entryFileNames: '[name].js',
      },
    },
  },
  publicDir: 'public', // Copy static files directly
});
