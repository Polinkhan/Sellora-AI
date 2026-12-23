'use client';

import { useParams } from 'next/navigation';
import { InboxView } from '@/components/inbox';

export default function ConversationPage() {
  return <InboxView open={useParams<{ id: string }>().id} />;
}
