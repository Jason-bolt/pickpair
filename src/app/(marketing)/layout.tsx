import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { SiteFooter } from "@/components/site-footer";

export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b">
        <nav aria-label="Main" className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Link href="/" className="mr-auto font-semibold">{process.env.NEXT_PUBLIC_APP_NAME}</Link>
          <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>Log in</Link>
          <Link href="/signup" className={buttonVariants({ size: "sm" })}>Get started</Link>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4">{children}</main>
      <SiteFooter />
    </div>
  );
}
