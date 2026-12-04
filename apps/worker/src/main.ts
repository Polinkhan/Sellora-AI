import { Worker } from 'bullmq';
import IORedis from 'ioredis';

/**
 * Background workers. Phase 0 runs one "system" queue so deploys can prove Redis
 * and the worker process work. AI, social, WhatsApp, courier and billing queues
 * join in later phases (see docs/MASTERPLAN.md, High-level architecture).
 */
const connection = new IORedis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

const system = new Worker(
  'system',
  async (job) => {
    if (job.name === 'ping') return { pong: true, at: new Date().toISOString() };
    throw new Error(`Unknown system job: ${job.name}`);
  },
  { connection },
);

system.on('ready', () => console.log('[worker] system queue ready'));
system.on('failed', (job, err) => console.error(`[worker] job ${job?.id} failed: ${err.message}`));

async function shutdown() {
  await system.close();
  await connection.quit();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
