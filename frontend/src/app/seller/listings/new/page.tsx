import { Suspense } from "react";
import ListingFlow from "./ListingFlow";

export const metadata = {
  title: "New Listing — Watch Bidder",
};

export default function NewListingPage() {
  return (
    <Suspense>
      <ListingFlow />
    </Suspense>
  );
}
