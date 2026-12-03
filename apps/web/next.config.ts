import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@jamlongpai/ui', '@jamlongpai/sim-core', '@jamlongpai/db'],
  // sharp is a native module: load it from node_modules instead of bundling it.
  serverExternalPackages: ['sharp'],
  experimental: {
    // A risk report carries one photo, already shrunk in the browser (the server allows 5 MB).
    serverActions: { bodySizeLimit: '6mb' },
  },
};

export default config;
