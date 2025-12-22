import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  build: {
    target: 'esnext',
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        background: resolve(__dirname, './src/background.js'),
        content: resolve(__dirname, './src/content/main.js'),
        auth: resolve(__dirname, './src/offScreenAuth.js'),          // auth.js
      },
      output: {
        entryFileNames: '[name].js',
      },
    },
  },
  publicDir: 'public',
});
