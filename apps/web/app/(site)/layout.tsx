import { SiteFooter } from '../_components/site/SiteFooter';
import { SiteHeader } from '../_components/site/SiteHeader';

/** Public pages on paper: the solid header and the full footer. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <SiteHeader />
      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
