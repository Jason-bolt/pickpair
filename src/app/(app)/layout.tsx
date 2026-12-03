import Link from "next/link";
import { requireUser } from "@/lib/session";
import { SignOutButton } from "./sign-out-button";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b print:hidden">
        <nav aria-label="Main" className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-3 text-sm">
          <Link href="/dashboard" className="font-semibold">
            {process.env.NEXT_PUBLIC_APP_NAME}
          </Link>
          <Link href="/dashboard" className="hover:underline">Groups</Link>
          <Link href="/settings" className="hover:underline">Settings</Link>
          <span className="ml-auto hidden truncate text-muted-foreground sm:inline">{user.name}</span>
          <SignOutButton />
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
