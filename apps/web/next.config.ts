import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@jamlongpai/ui', '@jamlongpai/sim-core', '@jamlongpai/db'],
};

export default config;
