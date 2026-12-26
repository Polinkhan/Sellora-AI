'use client';

import { useParams } from 'next/navigation';
import { PageEditor } from '@/components/page-editor';
import { ErrorNote, Skeleton } from '@/components/ui';
import type { EditorPage } from '@/lib/api';
import { useShopData } from '@/lib/shop';
import { useT } from '@/lib/i18n';

export default function EditorRoute() {
  const t = useT();
  const { key } = useParams<{ key: string }>();
  const { data, error } = useShopData<EditorPage>(`/pages/${key}`);
  if (error) return <div className="p-6"><ErrorNote>{error}</ErrorNote></div>;
  if (!data) return <Skeleton label={t('Loading editor…')} />;
  return <PageEditor key={key} pageKey={key} initial={data} />;
}
