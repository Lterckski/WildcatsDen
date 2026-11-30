import Link from "next/link";
import { CONTACT_EMAIL, LegalPage, ORG } from "@/components/legal-page";
import { PICKUP } from "@/lib/format";

export const metadata = { title: "Terms of Service" };

export default function Terms() {
  return (
    <LegalPage title="TERMS OF SERVICE">
      <p>
        Wildcats Den is the official merchandise store run by {ORG} (&ldquo;we&rdquo;, &ldquo;us&rdquo;). By placing an order
        on this website you agree to these terms.
      </p>

      <h2>Orders</h2>
      <p>
        You don&apos;t need an account to order. You must give a real name, email address and Philippine mobile number so we can
        reach you about your order. An order is confirmed once you receive an order code by email. We may cancel an order if an
        item turns out to be unavailable, if the payment can&apos;t be verified, or if the order looks fraudulent; if you already
        paid, we refund you in full.
      </p>
      <p>Anyone can order, whether or not they are a current CIT-U student. The student question is only used for our records.</p>

      <h2>Prices and payment</h2>
      <p>
        Prices are in Philippine pesos and may differ by size. The price charged is the one shown when you place the order. You can
        pay by <b>GCash</b>, sending the exact total and uploading your receipt so our staff can verify it, or in <b>cash</b> when
        you pick up. An order is not paid until staff confirm the GCash payment or receive the cash.
      </p>

      <h2>Pickup</h2>
      <p>
        All orders are picked up at the {PICKUP}. There is no delivery. We email you when your order is ready; bring your order
        code. Unpaid orders that are not claimed within 7 days of being placed are cancelled automatically and the items go back on
        sale. See <Link href="/returns">Pickup, Returns &amp; Refunds</Link> for details.
      </p>

      <h2>Product photos</h2>
      <p>
        We try to show colours and prints accurately, but screens differ and mockups may vary slightly from the finished product.
      </p>

      <h2>Acceptable use</h2>
      <p>
        Don&apos;t place fake orders, upload someone else&apos;s receipt, or try to interfere with the website. We may refuse orders
        from anyone who does.
      </p>

      <h2>Intellectual property</h2>
      <p>
        The Wildcats Den name, logo, designs and photos belong to {ORG} and CIT-U. You may not copy or resell them without written
        permission.
      </p>

      <h2>Liability</h2>
      <p>
        To the extent allowed by law, our responsibility for any order is limited to the amount you paid for it. Nothing in these
        terms limits your rights under the Consumer Act of the Philippines (RA 7394).
      </p>

      <h2>Changes and contact</h2>
      <p>
        We may update these terms; the date at the top shows the latest version. Questions? Email {CONTACT_EMAIL} or visit the SSG
        Office. Our <Link href="/privacy">Privacy Policy</Link> explains how we handle your information.
      </p>
    </LegalPage>
  );
}
