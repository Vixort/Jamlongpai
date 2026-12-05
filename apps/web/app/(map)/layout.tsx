import { hand } from '../_components/reports/hand';
import { SiteHeader } from '../_components/site/SiteHeader';

/**
 * Member pages that are one big map (the risk report page): the site header and the map filling the
 * rest of the screen. No member sidebar or tab bar; the header already links everywhere.
 * Each page checks the session itself with `requireUser`.
 */
export default function MapLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${hand.variable} flex h-dvh flex-col overflow-hidden bg-paper`}>
      <SiteHeader />
      <main id="main" className="relative min-h-0 flex-1">
        {children}
      </main>
    </div>
  );
}
