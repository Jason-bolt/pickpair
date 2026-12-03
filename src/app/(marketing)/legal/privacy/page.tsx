import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What we collect, why, and how participants' contact details stay private.",
  alternates: { canonical: "/legal/privacy" },
};
const app = process.env.NEXT_PUBLIC_APP_NAME ?? "PickPair";

export default function Privacy() {
  return (
    <article className="mx-auto grid max-w-[680px] gap-4 px-5 py-16 text-[17px] text-ink sm:py-24 [&_h2]:pt-6 [&_h2]:text-[21px] [&_h2]:font-semibold [&_li]:text-ink-2 [&_p]:text-ink-2 [&_ul]:grid [&_ul]:list-disc [&_ul]:gap-1 [&_ul]:pl-5">
      <h1 className="title-1 text-ink">Privacy policy</h1>
      <p className="text-[14px]">Template, pending legal review.</p>
      <h2>Who we are</h2>
      <p>{app} lets an organizer run a random gift-exchange draw for a group of people.</p>
      <h2>What we collect</h2>
      <ul>
        <li>Organizers: name, email address, password (stored hashed), default country.</li>
        <li>Participants (entered by the organizer): name, and optionally email, phone number and household.</li>
        <li>Draw data: rules, pairings, and an activity log of changes the organizer makes.</li>
        <li>
          Anonymous page-view counts (Vercel Web Analytics): no cookies, no personal data, and private link tokens are
          removed before anything is sent.
        </li>
      </ul>
      <h2>The organizer&apos;s responsibility</h2>
      <p>
        Organizers must have permission from each participant before entering their details. Participants&apos;
        email addresses and phone numbers are shown only to the organizer and are never shown to other participants.
      </p>
      <h2>How we use data</h2>
      <p>
        Only to run the draw: to compute pairings, show each participant their own result, and send the organizer
        account emails (verification and password reset). We don&apos;t sell data, show ads or send marketing email to
        participants.
      </p>
      <h2>Sub-processors</h2>
      <ul>
        <li>Vercel (hosting and anonymous page-view analytics)</li>
        <li>Neon (database)</li>
        <li>Resend (account emails)</li>
      </ul>
      <p>If paid delivery launches, the SMS and payment providers used for it will be listed here first.</p>
      <h2>Retention and deletion</h2>
      <p>
        Data is kept while the organizer&apos;s account exists. Deleting a group deletes its participants, rules, draws
        and links. Deleting the account deletes everything the organizer created, and every result link stops working.
      </p>
      <h2>Contact</h2>
      <p>Questions about your data: contact the organizer who added you, or us at privacy@{process.env.APP_DOMAIN ?? "example.com"}.</p>
    </article>
  );
}
