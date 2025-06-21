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
        auth: resolve(__dirname, './src/auth.js'),          // auth.js
        popup: resolve(__dirname, './popup/popup.html'),
      },
      output: {
        entryFileNames: '[name].js',
      },
    },
  },
  publicDir: 'public',
});
