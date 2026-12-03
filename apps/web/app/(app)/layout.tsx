import { SiteFooter } from '../_components/site/SiteFooter';
import { SiteHeader } from '../_components/site/SiteHeader';

/**
 * The person's own pages: account settings and their reports. No sidebar or tab bar; the header and
 * its account menu already link everywhere.
 * Every page checks the session itself with `requireUser` (the proxy only looks for the cookie).
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <SiteHeader />
      <main id="main" className="flex min-w-0 flex-1 flex-col">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
