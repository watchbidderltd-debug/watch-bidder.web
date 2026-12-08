import type { Metadata } from "next";
import LegalLayout, { LegalSection } from "@/components/marketing/LegalLayout";

export const metadata: Metadata = {
  title: "Privacy Policy · Watch Bidder",
  description: "How Watch Bidder collects, uses and protects your personal data.",
};

export default function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy" updated="draft — pending legal review">
      <LegalSection title="1. What we collect">
        <p>
          Account details you provide (name, email, phone, postcode or business address),
          photos and descriptions of watches you list, and technical data like IP address
          and device information needed to run the platform.
        </p>
      </LegalSection>

      <LegalSection title="2. How we use it">
        <p>
          To run auctions, match sellers with dealers, verify dealer applications, send
          transactional emails, and prevent fraud. We don&apos;t sell your data to third
          parties.
        </p>
      </LegalSection>

      <LegalSection title="3. Who can see it">
        <p>
          Other users never see your name, email or exact address through the platform.
          Auction listings show only the watch and its condition; contact details are
          exchanged only once a bid is accepted.
        </p>
      </LegalSection>

      <LegalSection title="4. Where it's stored">
        <p>
          Your data is stored on servers within the UK/EU. Photos are stored with our
          cloud storage provider under the same protections.
        </p>
      </LegalSection>

      <LegalSection title="5. Your rights">
        <p>
          Under UK GDPR you can request a copy of your data, ask us to correct it, or ask
          us to delete your account. Contact info@watch-bidder.com to exercise any of these.
        </p>
      </LegalSection>

      <LegalSection title="6. Contact">
        <p>Questions about this policy: info@watch-bidder.com</p>
      </LegalSection>
    </LegalLayout>
  );
}
