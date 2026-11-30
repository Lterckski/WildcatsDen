import { CONTACT_EMAIL, LegalPage } from "@/components/legal-page";
import { PICKUP } from "@/lib/format";

export const metadata = { title: "Pickup, Returns & Refunds" };

export default function Returns() {
  return (
    <LegalPage title="PICKUP, RETURNS & REFUNDS">
      <h2>Pickup</h2>
      <ul>
        <li>Pickup only, at the {PICKUP}, during office hours [days and times].</li>
        <li>We email you when your order is ready. Show your order code; anyone with the code can claim it for you.</li>
        <li>Unpaid orders (cash, or GCash we couldn&apos;t verify) that aren&apos;t claimed within 7 days of being placed are cancelled automatically and the items are released.</li>
        <li>Paid GCash orders are held until you claim them.</li>
      </ul>

      <h2>Cancelling an order</h2>
      <p>
        Email {CONTACT_EMAIL} or visit the SSG Office with your order code before you pick it up. If you paid by GCash, we refund the
        full amount to the same GCash number within [7] days.
      </p>

      <h2>Returns and exchanges</h2>
      <ul>
        <li><b>Wrong size:</b> you can exchange for another size within 7 days of pickup, if it&apos;s in stock and the item is unworn, unwashed and has its tags.</li>
        <li><b>Defective or wrong item:</b> tell us within 7 days of pickup and we&apos;ll replace it or refund you in full.</li>
        <li>We don&apos;t accept returns for change of mind on worn or washed items.</li>
      </ul>
      <p>Bring the item and your order code to the SSG Office. These terms don&apos;t limit your rights under the Consumer Act (RA 7394).</p>
    </LegalPage>
  );
}
