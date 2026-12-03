import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The terms for using the service to run gift-exchange draws.",
  alternates: { canonical: "/legal/terms" },
};
const app = process.env.NEXT_PUBLIC_APP_NAME ?? "PickPair";

export default function Terms() {
  return (
    <article className="mx-auto grid max-w-[680px] gap-4 px-5 py-16 text-[17px] text-ink sm:py-24 [&_h2]:pt-6 [&_h2]:text-[21px] [&_h2]:font-semibold [&_li]:text-ink-2 [&_p]:text-ink-2 [&_ul]:grid [&_ul]:list-disc [&_ul]:gap-1 [&_ul]:pl-5">
      <h1 className="title-1 text-ink">Terms of service</h1>
      <p className="text-[14px]">Template, pending legal review.</p>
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
