import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // Read the root .env so PORT and VITE_API_URL stay in one place.
  const env = loadEnv(mode, path.resolve(process.cwd(), '..'), '');
  const apiTarget = env.API_PROXY_TARGET || `http://localhost:${env.PORT || '4000'}`;

  return {
    envDir: '..',
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
