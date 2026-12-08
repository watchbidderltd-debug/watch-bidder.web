import type { Metadata } from "next";
import LegalLayout, { LegalSection } from "@/components/marketing/LegalLayout";

export const metadata: Metadata = {
  title: "Cookie Policy · Watch Bidder",
  description: "How Watch Bidder uses cookies and similar technology.",
};

export default function CookiesPage() {
  return (
    <LegalLayout title="Cookie Policy" updated="draft — pending legal review">
      <LegalSection title="1. What cookies we use">
        <p>
          We use a small number of cookies: one to keep you signed in, and one to remember
          your light/dark theme preference. We don&apos;t use advertising or
          cross-site tracking cookies.
        </p>
      </LegalSection>

      <LegalSection title="2. Why">
        <p>
          The session cookie is required for the platform to work — without it you&apos;d
          be signed out on every page. The theme preference is stored locally in your
          browser, not on our servers.
        </p>
      </LegalSection>

      <LegalSection title="3. Managing cookies">
        <p>
          Most browsers let you block or delete cookies in their settings. Blocking the
          session cookie will prevent you from staying signed in.
        </p>
      </LegalSection>

      <LegalSection title="4. Contact">
        <p>Questions about this policy: info@watch-bidder.com</p>
      </LegalSection>
    </LegalLayout>
  );
}
