import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDirectory = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: frontendDirectory,
  envDir: frontendDirectory,
  plugins: [react()],
});