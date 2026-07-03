'use client';

import { useParams } from 'next/navigation';
import DealerPublicProfile from '@/components/dealer/DealerPublicProfile';

export default function DealerDirectoryProfilePage() {
  const { id } = useParams<{ id: string }>();

  return (
    <DealerPublicProfile
      dealerId={id}
      backHref="/dealer/directory"
      inventoryHref={`/dealer/inventory/browse?dealer=${id}`}
      enableReview
    />
  );
}
