'use client';

import { useParams } from 'next/navigation';
import DealerPublicProfile from '@/components/dealer/DealerPublicProfile';

export default function SellerDealerProfilePage() {
  const { id } = useParams<{ id: string }>();

  // No inventory link — sellers cannot browse dealer stock. Access is gated
  // server-side to sellers who already have a transaction with this dealer.
  return (
    <DealerPublicProfile
      dealerId={id}
      backHref="/seller/dashboard"
      reviewerHrefBase="/seller/dealers"
    />
  );
}
