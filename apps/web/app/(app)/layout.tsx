import { AppSidebar, AppTabBar } from '../_components/site/AppNav';
import { SiteHeader } from '../_components/site/SiteHeader';

/**
 * Member pages: the header, a sidebar on wide screens and a tab bar on phones.
 * Every member page checks the session itself with `requireUser` (the proxy only looks for the cookie).
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <SiteHeader />
      <div className="mx-auto flex w-full max-w-[1920px] flex-1 gap-6 md:px-8 xl:px-12">
        <AppSidebar />
        <main id="main" className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
          {children}
        </main>
      </div>
      <AppTabBar />
    </div>
  );
}
