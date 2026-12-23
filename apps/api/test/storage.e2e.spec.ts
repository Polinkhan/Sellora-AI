import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ServiceUnavailableException } from '@nestjs/common';
import type { S3MediaStorage } from '../src/media/storage';

/** A bucket small enough to look into. */
describe('photo storage in a bucket', () => {
  const files = new Map<string, { body: Buffer; type?: string; cache?: string }>();
  const seen: string[] = [];
  let failures = 0;
  let server: Server;
  let storage: S3MediaStorage;

  beforeAll(async () => {
    server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        seen.push(`${req.method} ${req.headers.authorization ?? ''}`);
        if (failures-- > 0) return void res.writeHead(503).end();
        if (!/^AWS4-HMAC-SHA256 Credential=key-id\/\d{8}\/auto\/s3\/aws4_request, .*Signature=[0-9a-f]{64}$/.test(req.headers.authorization ?? '')) return void res.writeHead(403).end();
        const path = req.url!;
        if (req.method === 'PUT') files.set(path, { body: Buffer.concat(chunks), type: req.headers['content-type'], cache: req.headers['cache-control'] });
        if (req.method === 'DELETE') return void res.writeHead(files.delete(path) ? 204 : 404).end();
        const file = files.get(path);
        res.writeHead(file ? 200 : 404).end(req.method === 'GET' ? file?.body : undefined);
      });
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    Object.assign(process.env, {
      MEDIA_STORAGE: 's3',
      S3_ENDPOINT: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
      S3_BUCKET: 'photos',
      S3_ACCESS_KEY_ID: 'key-id',
      S3_SECRET_ACCESS_KEY: 'key-secret',
    });
    const { S3MediaStorage: Storage } = await import('../src/media/storage');
    storage = new Storage();
  });

  afterAll(() => new Promise((done) => server.close(done)));

  it('writes, reads and deletes with a signed request', async () => {
    const photo = Buffer.from([0xff, 0xd8, 1, 2, 3]);
    await storage.put('shop1/abc.jpg', photo);
    expect(files.get('/photos/shop1/abc.jpg')).toEqual({ body: photo, type: 'image/jpeg', cache: 'public, max-age=31536000, immutable' });
    expect(await storage.read('shop1/abc.jpg')).toEqual(photo);
    await storage.remove('shop1/abc.jpg');
    expect(files.size).toBe(0);
    // Deleting twice is fine: a cleanup may run again.
    await storage.remove('shop1/abc.jpg');
  });

  it('tries again when the bucket is busy, and says so when it stays busy', async () => {
    failures = 1;
    await storage.put('shop1/again.jpg', Buffer.from('x'));
    expect(files.has('/photos/shop1/again.jpg')).toBe(true);
    failures = 10;
    seen.length = 0;
    await expect(storage.put('shop1/never.jpg', Buffer.from('x'))).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(seen).toHaveLength(3);
    failures = 0;
    await expect(storage.read('shop1/missing.jpg')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
