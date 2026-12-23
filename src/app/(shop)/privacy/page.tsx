import { CONTACT_EMAIL, DPO, LegalPage, ORG } from "@/components/legal-page";

export const metadata = { title: "Privacy Policy" };

export default function Privacy() {
  return (
    <LegalPage title="PRIVACY POLICY">
      <p>
        {ORG} runs Wildcats Den and is the personal information controller for the data collected here. We follow the Data Privacy
        Act of 2012 (Republic Act No. 10173) and its implementing rules.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Your name, email address and mobile number</li>
        <li>Whether you are a current CIT-U student, and your student ID if you choose to give it</li>
        <li>What you ordered, the total, and how you paid</li>
        <li>For GCash payments: the reference number and the receipt screenshot you upload</li>
      </ul>
      <p>
        We don&apos;t collect card numbers or GCash login details, and we don&apos;t use advertising trackers. Your bag is saved only in
        your own browser. We count visits with Cloudflare Web Analytics, which sets no cookies. It shows us totals such as page views,
        country, device type and the site a visit came from, never your order or contact details.
      </p>

      <h2>Why we use it</h2>
      <ul>
        <li>To process your order, verify your payment, and release it to you at pickup</li>
        <li>To email you about your order (received, ready for pickup)</li>
        <li>To keep sales records and see how many buyers are CIT-U students</li>
      </ul>
      <p>
        We process this data because you place an order (to fulfil it) and because you consent at checkout. We never sell your data
        or use it for marketing without asking.
      </p>

      <h2>Who can see it</h2>
      <p>
        Only authorised SSG officers and staff who handle orders. We use trusted service providers to run the store: Supabase
        (database and file storage), Google (Gmail, for order emails), Netlify (website hosting) and Cloudflare (visit counts). They process data only on our behalf and
        may store it outside the Philippines.
      </p>

      <h2>How long we keep it</h2>
      <p>
        Order records are kept for [3 years] for accounting and audit. GCash receipt screenshots are deleted [90 days] after the order
        is claimed or cancelled. You can ask us to delete your data sooner unless we must keep it by law.
      </p>

      <h2>How we protect it</h2>
      <p>
        Data is sent over encrypted connections. Receipts are stored privately and only viewable by signed-in staff through
        short-lived links. Staff accounts are password-protected and access is limited by role.
      </p>

      <h2>Your rights</h2>
      <p>
        Under the Data Privacy Act you can ask to be informed, access your data, correct it, object to its processing, have it
        erased or blocked, get a copy, and claim damages. You may also file a complaint with the National Privacy Commission
        (privacy.gov.ph).
      </p>

      <h2>Contact our Data Protection Officer</h2>
      <p>
        {DPO}, {ORG}. Email {CONTACT_EMAIL}, or visit the SSG Office. We&apos;ll reply within [15] days.
      </p>
    </LegalPage>
  );
}
