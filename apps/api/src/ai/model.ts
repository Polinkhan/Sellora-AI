import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { Injectable, Logger } from '@nestjs/common';
import type { z } from 'zod/v4';

/** What went wrong, in words for the seller. `retry` = trying again may work. */
export class AiError extends Error {
  constructor(
    message: string,
    readonly retry = false,
  ) {
    super(message);
  }
}

export type Usage = { model: string; tokensIn: number; tokensOut: number; cacheRead: number; cacheWrite: number; costMicros: number };
export type Block = { text: string } | { image: Buffer };

export type Question<T> = {
  /** Short name for the logs, like "page". */
  task: string;
  /** Rules and catalog. The same for every shop, so it is cached. */
  system: string;
  content: Block[];
  schema: z.ZodType<T>;
  effort: 'low' | 'medium';
  /** The answer without an AI account: in development and in tests. */
  sample: () => T;
};

/** Asks a language model a question and gets checked data back. */
export abstract class TextModel {
  abstract ask<T>(question: Question<T>): Promise<{ value: T; usage: Usage }>;
}

const MODEL = 'claude-opus-5-6';
/** US dollars per million tokens, which is also millionths of a dollar per token. */
const PRICE = { in: 4, out: 20, cacheRead: 0.2, cacheWrite: 5 };
const BUSY = 'The AI is busy. Your credits are back. Try again in a few minutes.';

@Injectable()
export class ClaudeModel extends TextModel {
  private readonly logger = new Logger('Claude');
  private readonly client = new Anthropic({ timeout: 120_000 });

  async ask<T>({ task, system, content, schema, effort }: Question<T>) {
    const usage: Usage = { model: MODEL, tokensIn: 0, tokensOut: 0, cacheRead: 0, cacheWrite: 0, costMicros: 0 };
    // A second try, because an answer that doesn't fit the format is rare and usually fits the next time.
    for (let attempt = 1; ; attempt++) {
      const message = await this.send(system, content, schema, effort);
      const u = message.usage;
      usage.model = message.model;
      usage.tokensIn += u.input_tokens;
      usage.tokensOut += u.output_tokens;
      usage.cacheRead += u.cache_read_input_tokens ?? 0;
      usage.cacheWrite += u.cache_creation_input_tokens ?? 0;
      usage.costMicros = Math.round(usage.tokensIn * PRICE.in + usage.tokensOut * PRICE.out + usage.cacheRead * PRICE.cacheRead + usage.cacheWrite * PRICE.cacheWrite);
      if (message.stop_reason === 'refusal') throw new AiError("The AI can't write about this product. Your credits are back.");
      if (message.stop_reason === 'end_turn') {
        const text = message.content.filter((b) => b.type === 'text').at(-1)?.text ?? '';
        const parsed = schema.safeParse(readJson(text));
        if (parsed.success) return { value: parsed.data, usage };
      }
      this.logger.warn(`${task}: unusable answer (${message.stop_reason}), try ${attempt}`);
      if (attempt === 2) throw new AiError(BUSY, true);
    }
  }

  private async send(system: string, content: Block[], schema: z.ZodType, effort: 'low' | 'medium') {
    try {
      return await this.client.beta.messages.create({
        model: MODEL,
        max_tokens: 16_000,
        // When safety checks decline a harmless product by mistake, Anthropic's fallback model answers instead.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
        messages: [
          {
            role: 'user',
            content: content.map((b) =>
              'text' in b
                ? { type: 'text' as const, text: b.text }
                : { type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: b.image.toString('base64') } },
            ),
          },
        ],
        output_config: { effort, format: betaZodOutputFormat(schema) },
      });
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError || e instanceof Anthropic.APIConnectionError || e instanceof Anthropic.InternalServerError) {
        throw new AiError(BUSY, true);
      }
      if (e instanceof Anthropic.APIError) {
        // Our account or our request is wrong: the seller can't fix it and a retry won't help.
        this.logger.error(`ALERT Claude refused the request (${e.status}): ${e.message}`);
        throw new AiError("The AI isn't available right now. Your credits are back.");
      }
      throw e;
    }
  }
}

function readJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Answers from the product's own words, so every screen works without an AI account. Not for production. */
@Injectable()
export class SampleModel extends TextModel {
  /** Tests put their own answers here, by task. */
  readonly answers = new Map<string, () => unknown>();
  readonly asked: { task: string; text: string }[] = [];

  async ask<T>(q: Question<T>) {
    this.asked.push({ task: q.task, text: q.content.map((b) => ('text' in b ? b.text : '[photo]')).join('\n') });
    const value = q.schema.parse((this.answers.get(q.task) ?? q.sample)());
    return { value, usage: { model: 'sample', tokensIn: 0, tokensOut: 0, cacheRead: 0, cacheWrite: 0, costMicros: 0 } };
  }
}
