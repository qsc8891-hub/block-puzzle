import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { host: true, port: 5281 },
  build: { target: 'es2022' },
});
