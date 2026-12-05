import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

// The repo's one .env.local sits at the workspace root, where Next doesn't look. Load it here so
// server code and NEXT_PUBLIC_* values see it from the start. Values already set (Netlify's) win.
const rootEnv = fileURLToPath(new URL('../../.env.local', import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const config: NextConfig = {
  transpilePackages: ['@jamlongpai/ui', '@jamlongpai/sim-core', '@jamlongpai/db'],
  // sharp is a native module: load it from node_modules instead of bundling it.
  serverExternalPackages: ['sharp'],
  experimental: {
    // A risk report carries one photo, already shrunk in the browser (the server allows 4 MB; Netlify caps bodies at 6 MB).
    serverActions: { bodySizeLimit: '5mb' },
  },
};

export default config;
