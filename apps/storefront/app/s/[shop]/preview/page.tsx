import type { Metadata } from 'next';
import { Preview } from '@/components/preview';

export const metadata: Metadata = { title: 'Preview', robots: { index: false } };

/** An empty page that the console's editor fills. It holds no shop data of its own. */
export default function PreviewPage() {
  return <Preview />;
}
