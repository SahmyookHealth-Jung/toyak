'use client';

import { useRouter } from 'next/navigation';
import { CsmDashboard } from '@/components/CsmDashboard';

export default function CsmPage() {
  const router = useRouter();
  return <CsmDashboard key={router.bfcacheId} />;
}
