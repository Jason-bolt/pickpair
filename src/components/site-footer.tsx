import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t print:hidden">
      <nav aria-label="Legal" className="mx-auto flex max-w-5xl flex-wrap gap-4 px-4 py-6 text-sm text-muted-foreground">
        <span>© {process.env.NEXT_PUBLIC_APP_NAME}</span>
        <Link href="/legal/privacy" className="hover:underline">Privacy</Link>
        <Link href="/legal/terms" className="hover:underline">Terms</Link>
      </nav>
    </footer>
  );
}
