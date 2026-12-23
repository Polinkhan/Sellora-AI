import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@sellora/db';
import { createHmac } from 'node:crypto';
import { config } from '../config';
import { JobsService } from '../jobs/jobs.service';
import { PrismaService } from '../prisma/prisma.service';
import { ChannelsService, sameText } from './channels.service';
import { MessagesService } from './messages.service';
import { RepliesService, type FeedValue, type MessengerEvent } from './replies.service';

const MAX_TRIES = 5;
const KEEP_DAYS = 30;

type WhatsappMessage = {
  from: string;
  id: string;
  timestamp: string;
  type: string;
  text?: { body: string };
  button?: { payload: string; text: string };
  interactive?: { button_reply?: { id: string; title: string }; list_reply?: { id: string; title: string } };
  location?: { latitude: number; longitude: number; name?: string; address?: string };
} & Partial<Record<'image' | 'audio' | 'video' | 'document' | 'sticker', { id: string; mime_type?: string; caption?: string; filename?: string }>>;
type WhatsappValue = {
  metadata?: { phone_number_id: string };
  contacts?: { wa_id: string; profile?: { name?: string } }[];
  messages?: WhatsappMessage[];
  statuses?: { id: string; status: string; errors?: { code: number }[] }[];
  /** message_template_status_update */
  event?: string;
  message_template_id?: number | string;
  reason?: string;
};
export type MetaEvent = { object?: string; entry?: { id: string; changes?: { field: string; value: WhatsappValue & FeedValue }[]; messaging?: MessengerEvent[] }[] };

/** Takes in what Meta sends: checks the signature, stores the event, and handles it from a job. */
@Injectable()
export class WebhooksService {
  private readonly logger = new Logger('Webhooks');

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
    private readonly messages: MessagesService,
    private readonly channels: ChannelsService,
    private readonly replies: RepliesService,
  ) {
    jobs.handle('webhook.handle', ({ id }: { id: string }) => this.handle(id));
    jobs.every('webhooks.sweep', 2 * 60_000, () => this.sweep());
  }

  /** X-Hub-Signature-256 is an HMAC of the exact bytes Meta sent. */
  signed(body: Buffer | undefined, header: string | undefined): boolean {
    if (!body || !header) return false;
    return sameText(header, `sha256=${createHmac('sha256', config().META_APP_SECRET).update(body).digest('hex')}`);
  }

  async store(source: string, payload: object) {
    const { id } = await this.prisma.webhookEvent.create({ data: { source, payload: payload as Prisma.InputJsonObject } });
    await this.jobs.add('webhook.handle', { id });
  }

  async sweep() {
    await this.prisma.webhookEvent.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - KEEP_DAYS * 24 * 60 * 60_000) } } });
    const waiting = await this.prisma.webhookEvent.findMany({ where: { processedAt: null, attempts: { lt: MAX_TRIES }, createdAt: { lt: new Date(Date.now() - 60_000) } }, select: { id: true }, orderBy: { createdAt: 'asc' }, take: 200 });
    for (const { id } of waiting) await this.jobs.add('webhook.handle', { id });
  }

  /** Handling an event twice is harmless: every message carries Meta's own id. */
  async handle(id: string) {
    const event = await this.prisma.webhookEvent.findUnique({ where: { id } });
    if (!event || event.processedAt) return;
    try {
      await this.read(event.payload as MetaEvent);
      await this.prisma.webhookEvent.update({ where: { id }, data: { processedAt: new Date(), error: null } });
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      this.logger.error(`Event ${id}: ${error}`);
      await this.prisma.webhookEvent.update({ where: { id }, data: { attempts: { increment: 1 }, error: error.slice(0, 500) } });
    }
  }

  private async read(event: MetaEvent) {
    for (const entry of event.entry ?? []) {
      for (const { field, value } of entry.changes ?? []) {
        if (event.object === 'whatsapp_business_account') await this.whatsapp(field, value);
        if (event.object === 'page' && field === 'feed') await this.replies.comment(entry.id, value);
      }
      if (event.object === 'page') for (const m of entry.messaging ?? []) await this.replies.message(entry.id, m);
    }
  }

  private async whatsapp(field: string, value: WhatsappValue) {
    if (field === 'message_template_status_update' && value.message_template_id) {
      const status = ({ APPROVED: 'approved', REJECTED: 'rejected', PAUSED: 'paused', DISABLED: 'paused' } as Record<string, string>)[value.event ?? ''];
      if (status) await this.channels.templateChanged(String(value.message_template_id), status, value.reason && value.reason !== 'NONE' ? value.reason : null);
      return;
    }
    if (field !== 'messages' || !value.metadata) return;
    for (const s of value.statuses ?? []) await this.messages.statusChanged(s.id, s.status, s.errors?.[0]?.code ?? null);
    for (const m of value.messages ?? []) {
      if (m.type === 'reaction' || m.type === 'system') continue;
      const file = m.image ?? m.document ?? m.audio ?? m.video ?? m.sticker;
      const tapped = m.interactive?.button_reply ?? m.interactive?.list_reply;
      const place = m.location && [m.location.name, m.location.address, `https://maps.google.com/?q=${m.location.latitude},${m.location.longitude}`].filter(Boolean).join('\n');
      await this.messages.received(value.metadata.phone_number_id, {
        from: m.from,
        id: m.id,
        name: value.contacts?.find((c) => c.wa_id === m.from)?.profile?.name ?? '',
        at: new Date(Number(m.timestamp) * 1000 || Date.now()),
        type: ['text', 'image', 'audio', 'video', 'document', 'sticker', 'location'].includes(m.type) ? m.type : m.button || tapped ? 'button' : 'other',
        body: m.text?.body ?? m.button?.text ?? tapped?.title ?? place ?? file?.caption ?? file?.filename ?? '',
        data: file ? { mediaId: file.id, mime: file.mime_type ?? '' } : null,
        payload: m.button?.payload ?? tapped?.id ?? null,
      });
    }
  }
}
