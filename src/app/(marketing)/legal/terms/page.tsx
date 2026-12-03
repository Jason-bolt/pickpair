import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms of service" };
const app = process.env.NEXT_PUBLIC_APP_NAME ?? "PickPair";

export default function Terms() {
  return (
    <article className="grid max-w-2xl gap-4 py-12 text-sm [&_h2]:pt-4 [&_h2]:text-lg [&_h2]:font-semibold">
      <h1 className="text-3xl font-semibold">Terms of service</h1>
      <p className="text-muted-foreground">Template, pending legal review.</p>
      <h2>Using {app}</h2>
      <p>You may use {app} to organize draws for groups you take part in or run. You must be old enough to agree to these terms where you live.</p>
      <h2>Your content</h2>
      <p>
        You are responsible for the details you enter, and for having each participant&apos;s permission to enter
        them. Don&apos;t use {app} to contact people who haven&apos;t agreed to take part.
      </p>
      <h2>Result links</h2>
      <p>Anyone holding a result link can see that one result. Share links privately; you can reissue a link if it leaks.</p>
      <h2>Availability</h2>
      <p>{app} is provided as is. We aim to keep it running but don&apos;t guarantee it will always be available or error-free.</p>
      <h2>Ending your account</h2>
      <p>You can delete your account at any time from Settings. We may suspend accounts that abuse the service.</p>
      <h2>Changes</h2>
      <p>We&apos;ll post changes to these terms on this page.</p>
    </article>
  );
}
