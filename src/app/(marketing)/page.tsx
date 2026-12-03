import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { GiftRing } from "@/components/gift-ring";

const app = process.env.NEXT_PUBLIC_APP_NAME ?? "PickPair";

const steps = [
  { t: "Add your people", d: "Type names in, or import a spreadsheet of up to 500." },
  { t: "Set the rules", d: "Put couples in a household. Add anyone who shouldn't draw someone else." },
  { t: "Draw names", d: "Redraw or swap two pairings until you're happy, then lock it." },
  { t: "Send private links", d: "Each person gets their own link. Share it on WhatsApp or copy it anywhere." },
];

const faqs = [
  { q: "Who can see the pairings?", a: "You, the organizer, see every pairing. Each participant sees only their own result through their private link." },
  { q: "Is it really random?", a: "Yes. Every draw uses a fresh random seed and, wherever the rules allow, every valid outcome is equally likely. Each result page shows how many times the organizer redrew before locking." },
  { q: "What if a link gets forwarded?", a: "Anyone with a link can see that one result. If a link goes to the wrong person, reissue it from the Draw tab and the old one stops working." },
  { q: "Can each person give more than one gift?", a: "Yes. Choose up to 10 gifts per person. Everyone gives and receives the same number." },
  { q: "Do participants need an account?", a: "No. Only the organizer signs up. Participants' emails and phone numbers are never shown to anyone else." },
  { q: "Does it cost anything?", a: `${app} is free, with no ads. Later we'll offer to email or text each person their link for a small per-draw fee.` },
];

export const metadata: Metadata = {
  title: { absolute: `${app}: free Secret Santa generator with households and exclusions` },
  alternates: { canonical: "/" },
};

/** schema.org data for rich results: the app itself and the FAQ below. */
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      name: app,
      url: process.env.NEXT_PUBLIC_APP_URL,
      applicationCategory: "LifestyleApplication",
      operatingSystem: "Any",
      browserRequirements: "Requires a modern web browser",
      description:
        "Secret Santa name draws with households, exclusions, no-repeat pairings, several gifts per person and private reveal links.",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    {
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ],
};

export default function Landing() {
  return (
    <>
      <script
        type="application/ld+json"
        // Escape "<" so no string in the data can close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <section className="overflow-hidden px-5 pt-16 pb-10 text-center sm:pt-24">
        <h1 className="display mx-auto max-w-[14ch]">Draw names. Keep the secret.</h1>
        <p className="intro mx-auto mt-5 max-w-[38rem]">
          Secret Santa for families, offices and churches. Set who can&apos;t draw whom, give everyone a private link,
          and let {app} handle the fair part.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
          <Link href="/signup" className={buttonVariants({ size: "lg" })}>
            Start a free draw
          </Link>
          <Link href="#how" className="text-link text-[17px]">
            See how it works
          </Link>
        </div>
        <div className="mt-6 sm:-mt-2">
          <GiftRing />
        </div>
      </section>

      <section className="bg-band px-5 py-20 sm:py-28" aria-labelledby="rules-h">
        <div className="mx-auto max-w-[980px]">
          <h2 id="rules-h" className="title-1 max-w-[18ch]">Rules that keep it fair.</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-6">
            <article className="rounded-[28px] bg-white p-8 md:col-span-4 md:row-span-2 sm:p-10">
              <h3 className="title-2">When a draw can&apos;t work, it tells you why.</h3>
              <p className="mt-3 max-w-[34rem] text-ink-2">
                No mystery errors. {app} names the people who can&apos;t be placed and how many options they have.
              </p>
              <div className="mt-8 rounded-[18px] border border-destructive/20 bg-destructive/5 p-5 text-[15px]">
                <p className="font-semibold text-destructive">This draw isn&apos;t possible</p>
                <p className="mt-1 text-ink">
                  Abena, Ama and Kofi can only give to Jane and John (2 people), which isn&apos;t enough for 3 gifts.
                  Remove a household or exclusion involving these people, or add more participants.
                </p>
              </div>
            </article>
            <article className="rounded-[28px] bg-white p-8 md:col-span-2">
              <h3 className="text-[21px] font-semibold">Households</h3>
              <p className="mt-2 text-[15px] text-ink-2">Couples and roommates never draw each other.</p>
            </article>
            <article className="rounded-[28px] bg-white p-8 md:col-span-2">
              <h3 className="text-[21px] font-semibold">No repeats</h3>
              <p className="mt-2 text-[15px] text-ink-2">Last year&apos;s pairings are avoided automatically.</p>
            </article>
            <article className="grid gap-6 rounded-[28px] bg-ink p-8 text-white md:col-span-6 md:grid-cols-[1fr_auto] md:items-center sm:p-10">
              <div>
                <h3 className="title-2">One gift, or ten.</h3>
                <p className="mt-2 max-w-[30rem] text-white/70">
                  Big office exchange? Everyone can give to several people, and everyone still receives the same number.
                </p>
              </div>
              <p className="text-[64px] leading-none font-semibold tracking-[-0.04em] sm:text-[96px]" aria-hidden="true">
                1–10
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="px-5 py-20 sm:py-28" aria-labelledby="private-h">
        <div className="mx-auto grid max-w-[980px] items-center gap-12 md:grid-cols-2">
          <div>
            <h2 id="private-h" className="title-1">Private by design.</h2>
            <p className="intro mt-4">
              Each person opens their own link and taps to reveal who they&apos;re buying for. Nobody needs an account,
              and nobody sees anyone else&apos;s phone number or email.
            </p>
          </div>
          <div className="mx-auto w-full max-w-[340px]" aria-hidden="true">
            <div className="rounded-[28px] bg-band p-3">
              <div className="grid aspect-[4/5] content-between rounded-[22px] p-7 text-white" style={{ background: "var(--ribbon)" }}>
                <p className="text-[15px] text-white/80">Owusu family Christmas</p>
                <div>
                  <p className="text-[17px] text-white/85">Kwame, you&apos;re buying for</p>
                  <p className="mt-1 text-[40px] leading-tight font-semibold tracking-[-0.03em]">Efua Mensah</p>
                </div>
                <p className="grid text-[13px] text-white/75"><span>Budget GHS 200</span><span>24 December</span></p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="scroll-mt-14 bg-band px-5 py-20 sm:py-28" aria-labelledby="how-h">
        <div className="mx-auto max-w-[980px]">
          <h2 id="how-h" className="title-1">Four steps. About five minutes.</h2>
          <ol className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.t} className="border-t border-hairline pt-5">
                <p className="text-[40px] leading-none font-semibold tracking-[-0.04em] text-hairline" aria-hidden="true">
                  {i + 1}
                </p>
                <h3 className="mt-4 text-[19px] font-semibold">{s.t}</h3>
                <p className="mt-1.5 text-[15px] text-ink-2">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="faq" className="scroll-mt-14 px-5 py-20 sm:py-28" aria-labelledby="faq-h">
        <div className="mx-auto max-w-[760px]">
          <h2 id="faq-h" className="title-1 text-center">Questions</h2>
          <div className="mt-10 border-t border-hairline">
            {faqs.map((f) => (
              <details key={f.q} className="group border-b border-hairline">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[19px] font-semibold [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-ink-2 transition-transform group-open:rotate-45" aria-hidden="true">
                    <path d="M8 2v12M2 8h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </summary>
                <p className="max-w-[62ch] pb-6 text-[17px] text-ink-2">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-band px-5 py-20 text-center sm:py-24">
        <h2 className="title-1">Ready when you are.</h2>
        <p className="intro mx-auto mt-3 max-w-[32rem]">Free, with no ads and no marketing emails to your people.</p>
        <Link href="/signup" className={`${buttonVariants({ size: "lg" })} mt-8`}>
          Start a free draw
        </Link>
      </section>
    </>
  );
}
