import type { Metadata } from "next";
import { Logo } from "@/components/brand";
import { SiteFooter } from "@/components/site-footer";

/** Account pages stay out of search results; sign-up and log-in opt back in below. */
export const metadata: Metadata = { robots: { index: false, follow: true } };

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-band">
      <header className="mx-auto flex h-12 w-full max-w-[980px] items-center px-5">
        <Logo />
      </header>
      <main className="flex flex-1 items-start justify-center px-5 pt-8 pb-16 sm:items-center sm:pt-0">
        <div className="grid w-full max-w-[440px] gap-7 rounded-[28px] bg-white p-7 shadow-[0_2px_40px_rgba(0,0,0,0.04)] sm:p-10">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
