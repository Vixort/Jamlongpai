import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

// The repo's one .env.local sits at the workspace root, where Next doesn't look. Load it here so
// server code and NEXT_PUBLIC_* values see it from the start. Values already set (Netlify's) win.
const rootEnv = fileURLToPath(new URL('../../.env.local', import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

// Which commit this build came from and when it was built, shown in the footer so anyone can tell
// whether the live site has the latest push. Netlify sets COMMIT_REF; locally ask git.
function commitSha(): string {
  if (process.env.COMMIT_REF) return process.env.COMMIT_REF.slice(0, 7);
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'dev';
  }
}

const config: NextConfig = {
  env: {
    NEXT_PUBLIC_BUILD_SHA: commitSha(),
    NEXT_PUBLIC_BUILD_TIME: new Date().toISOString(),
  },
  transpilePackages: ['@jamlongpai/ui', '@jamlongpai/sim-core', '@jamlongpai/db'],
  // sharp is a native module: load it from node_modules instead of bundling it.
  serverExternalPackages: ['sharp'],
  // Files in public/ have no hash in their names, so hosts send them with max-age=0 and the browser asks
  // again on every page. Photos, city models and textures rarely change: keep them for a day, and use
  // a stale copy for a week while checking for a new one.
  async headers() {
    const cache = [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }];
    return ['photos', 'home', 'places', 'textures', 'games', 'news'].map((dir) => ({
      source: `/${dir}/:file(.*\\.(?:webp|jpg|png|json|glb))`,
      headers: cache,
    }));
  },
  experimental: {
    // A risk report carries one photo, already shrunk in the browser (the server allows 4 MB; Netlify caps bodies at 6 MB).
    serverActions: { bodySizeLimit: '5mb' },
  },
};

export default config;
