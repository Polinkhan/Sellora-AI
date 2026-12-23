import { Global, Injectable, Logger, Module, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { Queue, Worker, type Job } from 'bullmq';
import IORedis from 'ioredis';
import { config } from '../config';

/** `ai` is separate, so slow page generation never holds up courier or message jobs. */
type QueueName = 'main' | 'ai';
type Handler = { queue: QueueName; run: (data: never) => Promise<unknown> };
const CONCURRENCY: Record<QueueName, number> = { main: 10, ai: 4 };

/**
 * Background work. A job only says "look at this row": the state lives in PostgreSQL, handlers
 * can run twice without harm, and a repeating sweep picks up rows whose job was lost.
 *
 * Tests keep jobs in memory and run them with drain().
 */
@Injectable()
export class JobsService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger('Jobs');
  private readonly handlers = new Map<string, Handler>();
  private readonly repeats = new Map<string, number>();
  private readonly memory: { name: string; data: unknown }[] = [];
  private readonly inMemory = config().NODE_ENV === 'test';
  private readonly queues = new Map<QueueName, Queue>();
  private readonly workers: Worker[] = [];
  private readonly connections: IORedis[] = [];

  /** Says what a job does. Call from a service's constructor. */
  handle<T>(name: string, run: (data: T) => Promise<unknown>, queue: QueueName = 'main') {
    this.handlers.set(name, { queue, run: run as Handler['run'] });
  }

  /** Runs a handler again and again, on one worker at a time. */
  every(name: string, ms: number, run: () => Promise<unknown>) {
    this.handle(name, run);
    this.repeats.set(name, ms);
  }

  /** Never throws: the row is saved already, and the sweep finds it if Redis is down now. */
  async add(name: string, data: object, { delayMs = 0 }: { delayMs?: number } = {}): Promise<void> {
    const handler = this.handlers.get(name);
    if (!handler) throw new Error(`Unknown job: ${name}`);
    if (this.inMemory) {
      this.memory.push({ name, data });
      return;
    }
    try {
      await this.queue(handler.queue).add(name, data, {
        delay: delayMs,
        attempts: 5,
        backoff: { type: 'exponential', delay: 10_000 },
        removeOnComplete: 500,
        removeOnFail: 2000,
      });
    } catch (e) {
      this.logger.error(`Could not queue ${name}: ${e}`);
    }
  }

  /** Tests: runs everything waiting, including the jobs those jobs add. */
  async drain(): Promise<void> {
    for (let job = this.memory.shift(); job; job = this.memory.shift()) await this.run(job.name, job.data);
  }

  async run(name: string, data: unknown = {}): Promise<unknown> {
    const handler = this.handlers.get(name);
    if (!handler) throw new Error(`Unknown job: ${name}`);
    return handler.run(data as never);
  }

  async onApplicationBootstrap() {
    if (this.inMemory || config().RUN_JOBS !== 'true') return;
    for (const name of ['main', 'ai'] as const) {
      const worker = new Worker(name, (job: Job) => this.run(job.name, job.data), {
        connection: this.connect(null),
        prefix: 'sellora',
        concurrency: CONCURRENCY[name],
      });
      worker.on('failed', (job, e) => this.logger.error(`${job?.name} failed (try ${job?.attemptsMade}): ${e.message}`));
      worker.on('error', (e) => this.logger.error(`Redis: ${e.message}`));
      this.workers.push(worker);
    }
    for (const [name, every] of this.repeats) {
      await this.queue('main')
        .upsertJobScheduler(name, { every }, { name, data: {}, opts: { removeOnComplete: 20, removeOnFail: 200 } })
        .catch((e) => this.logger.error(`Could not schedule ${name}: ${e}`));
    }
    this.logger.log(`Working on ${this.handlers.size} kinds of jobs`);
  }

  async onModuleDestroy() {
    // Lets running jobs finish before the process ends.
    await Promise.all(this.workers.map((w) => w.close()));
    await Promise.all([...this.queues.values()].map((q) => q.close()));
    this.connections.forEach((c) => c.disconnect());
  }

  private queue(name: QueueName): Queue {
    let queue = this.queues.get(name);
    if (!queue) {
      queue = new Queue(name, { connection: this.connect(2), prefix: 'sellora' });
      queue.on('error', () => undefined);
      this.queues.set(name, queue);
    }
    return queue;
  }

  /** Workers wait for Redis for ever; adding a job gives up quickly, so a request isn't stuck on it. */
  private connect(maxRetriesPerRequest: number | null): IORedis {
    const connection = new IORedis(config().REDIS_URL, { maxRetriesPerRequest });
    connection.on('error', () => undefined);
    this.connections.push(connection);
    return connection;
  }
}

@Global()
@Module({ providers: [JobsService], exports: [JobsService] })
export class JobsModule {}
