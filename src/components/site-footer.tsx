import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="bg-band print:hidden">
      <div className="mx-auto max-w-[980px] px-5 py-6 text-[12px] text-ink-2">
        <p className="border-b border-hairline pb-4">
          Results are private: each person sees only their own. Organizers see every pairing.
        </p>
        <nav aria-label="Legal" className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-4">
          <span>Copyright © {new Date().getFullYear()} {process.env.NEXT_PUBLIC_APP_NAME}</span>
          <Link href="/legal/privacy" className="hover:underline">Privacy Policy</Link>
          <Link href="/legal/terms" className="hover:underline">Terms of Use</Link>
        </nav>
      </div>
    </footer>
  );
}
