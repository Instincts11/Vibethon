import { AppHeader } from "@/components/shell/app-header";
import { SiteFooter } from "@/components/shell/site-footer";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="ft-app ft-page min-h-screen">
      <AppHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-screen-2xl px-2 py-6 sm:px-4 lg:px-8">{children}</main>
      <SiteFooter />
    </div>
  );
}
