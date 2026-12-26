'use client';

import { useParams } from 'next/navigation';
import { PostEditor } from '@/components/post-editor';
import { ErrorNote, Skeleton } from '@/components/ui';
import { useT } from '@/lib/i18n';
import type { Post } from '@/lib/posts';
import { useShopData } from '@/lib/shop';

export default function PostPage() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const { data, setData, error } = useShopData<Post>(`/posts/${id}`);
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!data) return <Skeleton label={t('Loading post…')} />;
  return <PostEditor key={data.id} post={data} onChange={setData} />;
}
