import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Content-Security-Policy is injected into production builds only (the dev server needs inline scripts for HMR)
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "connect-src 'self' http://localhost:5000 http://127.0.0.1:5000",
  "frame-src 'self' blob: http://localhost:5000 http://127.0.0.1:5000",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'"
].join('; ');

const injectCsp = () => ({
  name: 'inject-csp',
  apply: 'build',
  transformIndexHtml: (html) =>
    html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`)
});

export default defineConfig(({ mode }) => ({
  plugins: [react(), injectCsp()],
  // Relative base so the mobile (PWA) build runs from any folder or GitHub Pages path
  base: mode === 'mobile' ? './' : '/',
  optimizeDeps: {
    exclude: ['pdfjs-dist']
  }
}));
