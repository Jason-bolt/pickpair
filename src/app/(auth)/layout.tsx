import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <>
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-10">
      <Link href="/" className="text-center text-xl font-semibold">
        {process.env.NEXT_PUBLIC_APP_NAME}
      </Link>
      {children}
    </main>
    <SiteFooter />
    </>
  );
}
