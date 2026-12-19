import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { env } from 'node:process';

export default defineConfig(({ command }) => {
  if (command === 'build' && env.VERCEL === '1') {
    const renderOrigin = env.RENDER_API_ORIGIN ?? '';
    if (!/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(renderOrigin) ||
        env.VITE_SOCKET_URL !== renderOrigin) {
      throw new Error('Set RENDER_API_ORIGIN and VITE_SOCKET_URL to the same verified HTTPS Render origin.');
    }
    if (env.VITE_API_URL && env.VITE_API_URL !== '/api') {
      throw new Error('Set VITE_API_URL to /api for the Vercel deployment.');
    }
    if (!/^[A-Za-z0-9_-]{43,128}$/.test(env.API_PROXY_KEY ?? '')) {
      throw new Error('Configure the server-side API_PROXY_KEY in Vercel.');
    }
  }
  return {
    server: { host: '127.0.0.1', port: 5176, strictPort: true },
    plugins: [react()],
  };
});
