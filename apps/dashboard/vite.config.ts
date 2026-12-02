import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
export default defineConfig(({ command }) => ({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: process.env.QA_BASE_PATH ?? './',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'local-dev-csp',
      transformIndexHtml(html: string) {
        return command === 'serve'
          ? html.replace(
              /<meta\s+http-equiv="Content-Security-Policy"[\s\S]*?\/>/i,
              '',
            )
          : html;
      },
    },
  ],
  build: { outDir: 'dist', emptyOutDir: true },
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
}));
