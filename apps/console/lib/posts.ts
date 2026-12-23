import type { Caption, PolicyProblem, PostImageInput } from '@sellora/shared';
import type { Image } from './api';

export type PostStatus = 'draft' | 'scheduled' | 'publishing' | 'published' | 'failed';
export type PostImage = Image & { design: PostImageInput | null };
export type Post = {
  id: string;
  status: PostStatus;
  caption: string;
  captions: Caption[];
  images: PostImage[];
  product: { id: string; name: string; images: Image[] } | null;
  link: string;
  warnings: PolicyProblem[];
  /** Its day on the content calendar, and why the AI chose it. */
  plannedAt: string | null;
  idea: string;
  channel: { id: string; name: string } | null;
  scheduledAt: string | null;
  publishedAt: string | null;
  permalink: string | null;
  problem: string | null;
  /** From buyers who came through this post's link. */
  orders: number;
  sales: number;
  createdAt: string;
};

export const POST_STATUS: Record<PostStatus, { label: string; tone: 'neutral' | 'brand' | 'strong' | 'danger' }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  scheduled: { label: 'Scheduled', tone: 'brand' },
  publishing: { label: 'Publishing…', tone: 'brand' },
  published: { label: 'On Facebook', tone: 'strong' },
  failed: { label: 'Not published', tone: 'danger' },
};
