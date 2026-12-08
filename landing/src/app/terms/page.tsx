import type { Metadata } from "next";
import LegalLayout, { LegalSection } from "@/components/marketing/LegalLayout";

export const metadata: Metadata = {
  title: "Terms of Service · Watch Bidder",
  description: "The terms that govern use of the Watch Bidder marketplace.",
};

export default function TermsPage() {
  return (
    <LegalLayout title="Terms of Service" updated="draft — pending legal review">
      <LegalSection title="1. Who these terms are for">
        <p>
          These terms govern use of the Watch Bidder platform by sellers listing watches and by
          dealers bidding on them. By creating an account or using the site, you agree to
          them.
        </p>
      </LegalSection>

      <LegalSection title="2. The marketplace">
        <p>
          Watch Bidder connects private sellers with vetted UK dealers through sealed-bid
          auctions. We provide the platform; the sale itself is agreed directly between
          seller and dealer once an offer is accepted.
        </p>
      </LegalSection>

      <LegalSection title="3. Accounts and eligibility">
        <p>
          You must provide accurate information when registering and keep your account
          credentials secure. Dealer accounts are subject to verification before they can
          bid.
        </p>
      </LegalSection>

      <LegalSection title="4. Listings and bidding">
        <p>
          Sellers are responsible for the accuracy of what they list. Bids submitted by
          dealers are binding offers; accepting one forms an agreement to complete the sale
          on the stated terms.
        </p>
      </LegalSection>

      <LegalSection title="5. Fees">
        <p>
          Listing and bidding are free. A success fee applies only when a seller accepts a
          bid, charged as a percentage of the agreed sale price.
        </p>
      </LegalSection>

      <LegalSection title="6. Liability">
        <p>
          Watch Bidder is not a party to the sale between seller and dealer and is not liable for
          disputes arising from it, beyond the dispute-resolution process available on the
          platform.
        </p>
      </LegalSection>

      <LegalSection title="7. Governing law">
        <p>These terms are governed by the laws of England and Wales.</p>
      </LegalSection>

      <LegalSection title="Contact">
        <p>Questions about these terms: info@watch-bidder.com</p>
      </LegalSection>
    </LegalLayout>
  );
}
