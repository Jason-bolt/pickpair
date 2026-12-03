import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

const app = process.env.NEXT_PUBLIC_APP_NAME ?? "PickPair";

const steps = [
  { t: "Add your people", d: "Type names in, or import a spreadsheet of hundreds at once." },
  { t: "Set the rules", d: "Households and exclusions make sure partners and roommates never draw each other." },
  { t: "Draw", d: "A fair, random draw. Everyone gives to N people and receives from N people." },
  { t: "Share private links", d: "Each person gets their own link. Send it on WhatsApp, copy it, or tell them in person." },
];

const faqs = [
  { q: "Who can see the pairings?", a: "The organizer sees every pairing. Each participant sees only their own result through their private link." },
  { q: "Is it really random?", a: "Yes. Each draw uses a fresh random seed, and every valid outcome is equally likely whenever possible. The reveal page shows how many times the organizer redrew before locking." },
  { q: "What if a link gets forwarded?", a: "Anyone holding a link can see that one result. If a link is shared by mistake, the organizer can reissue it, which makes the old one stop working." },
  { q: "What if the draw is impossible?", a: `${app} tells you exactly which people can't be placed and why, so you know which rule to relax.` },
  { q: "Can each person give more than one gift?", a: "Yes. Pick how many gifts each person gives (up to 10). Everyone gives and receives the same number." },
  { q: "Do participants need an account?", a: "No. Only the organizer signs up. Participants' contact details are never shown to anyone else." },
];

export default function Landing() {
  return (
    <div className="grid gap-20 py-16">
      <section className="grid gap-6 text-center">
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">Fair gift-exchange draws, without the spreadsheet.</h1>
        <p className="mx-auto max-w-2xl text-lg text-pretty text-muted-foreground">
          {app} runs Secret Santa–style draws for families, offices, churches and schools. Households, exclusions,
          several gifts per person, and a private result link for everyone. No ads.
        </p>
        <div className="flex justify-center gap-3">
          <Link href="/signup" className={buttonVariants({ size: "lg" })}>Start a free draw</Link>
          <Link href="/login" className={buttonVariants({ size: "lg", variant: "outline" })}>Log in</Link>
        </div>
      </section>

      <section aria-labelledby="how-h" className="grid gap-6">
        <h2 id="how-h" className="text-2xl font-semibold">How it works</h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.t} className="rounded-xl border p-5">
              <p className="text-sm text-muted-foreground">Step {i + 1}</p>
              <h3 className="font-medium">{s.t}</h3>
              <p className="pt-1 text-sm text-muted-foreground">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="price-h" className="grid gap-3 rounded-xl bg-muted p-6">
        <h2 id="price-h" className="text-2xl font-semibold">Pricing</h2>
        <p>
          <strong>Free:</strong> unlimited draws, up to 500 people per group, private links you share yourself.
        </p>
        <p>Coming soon: we email or text each person their link for you, for a small per-draw fee.</p>
      </section>

      <section aria-labelledby="faq-h" className="grid gap-4">
        <h2 id="faq-h" className="text-2xl font-semibold">Questions</h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          {faqs.map((f) => (
            <div key={f.q} className="rounded-xl border p-5">
              <dt className="font-medium">{f.q}</dt>
              <dd className="pt-1 text-sm text-muted-foreground">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
