import Link from "next/link";
import { Logo } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";
import { SiteFooter } from "@/components/site-footer";

export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="frost sticky top-0 z-40 border-b border-black/5">
        <nav aria-label="Main" className="mx-auto flex h-12 max-w-[980px] items-center gap-6 px-5 text-[13px]">
          <Logo />
          <div className="ml-auto hidden items-center gap-6 text-ink/80 sm:flex">
            <Link href="/#how" className="hover:text-ink">How it works</Link>
            <Link href="/#faq" className="hover:text-ink">Questions</Link>
          </div>
          <Link href="/login" className="ml-auto text-ink/80 hover:text-ink sm:ml-0">Log in</Link>
          <Link href="/signup" className={buttonVariants({ size: "xs" })}>Get started</Link>
        </nav>
      </header>
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
