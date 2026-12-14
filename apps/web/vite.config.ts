import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
export default defineConfig({
  plugins: [react()], base: './',
  resolve: { alias: { '@calc': path.resolve(__dirname, '../../packages/calc/src/index.ts'), '@shared': path.resolve(__dirname, '../../packages/shared/src/prompts.ts') } },
  server: { port: 5173 },
});
