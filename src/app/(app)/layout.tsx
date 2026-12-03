import type { Metadata } from "next";
import { Logo } from "@/components/brand";
import { requireUser } from "@/lib/session";
import { NavLinks } from "./nav-links";
import { SignOutButton } from "./sign-out-button";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  return (
    <div className="flex min-h-full flex-1 flex-col bg-band print:bg-white">
      <header className="frost sticky top-0 z-40 border-b border-black/5 print:hidden">
        <nav aria-label="Main" className="mx-auto flex h-12 max-w-[1080px] items-center gap-5 px-5 text-[13px] sm:gap-7">
          <Logo href="/dashboard" />
          <NavLinks />
          <span className="ml-auto hidden truncate text-ink-2 sm:inline">{user.name}</span>
          <SignOutButton />
        </nav>
      </header>
      <main className="mx-auto w-full max-w-[1080px] flex-1 px-5 pt-10 pb-20 sm:pt-14">{children}</main>
    </div>
  );
}
