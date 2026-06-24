import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer, type Server } from 'node:http';
import test from 'node:test';
import express from 'express';
import { registerMediaRoutes } from './media-stream.js';
import type { AppStore } from './store.js';

interface TestServer {
  baseUrl: string;
  close: () => Promise<void>;
}

async function startTestServer(store: Pick<AppStore, 'history'>): Promise<TestServer> {
  const app = express();
  registerMediaRoutes(app, store as AppStore);
  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(400).json({ error: error instanceof Error ? error.message : String(error) });
  });

  const server: Server = createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.equal(typeof address, 'object');
  assert.ok(address);

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () => new Promise(resolve => server.close(() => resolve()))
  };
}

test('streams only files from completed history with range support', async () => {
  const tempRoot = await mkdtemp(path.join(tmpdir(), 'anidl-media-stream-'));
  const mediaPath = path.join(tempRoot, 'sample.mp4');
  await writeFile(mediaPath, Buffer.from('0123456789'));
  const store = {
    history: [{
      id: 'history-1',
      videoId: 'abc123',
      title: 'Sample',
      channel: 'Channel',
      thumbnail: '',
      mode: 'video' as const,
      quality: 1080,
      videoFormat: 'mp4' as const,
      audioFormat: 'mp3' as const,
      filePath: mediaPath,
      bytes: 10,
      completedAt: new Date('2026-06-23T00:00:00.000Z').toISOString()
    }]
  };
  const server = await startTestServer(store);

  try {
    const response = await fetch(`${server.baseUrl}/api/media/history-1`, {
      headers: { Range: 'bytes=2-5' }
    });

    assert.equal(response.status, 206);
    assert.equal(response.headers.get('accept-ranges'), 'bytes');
    assert.equal(response.headers.get('content-range'), 'bytes 2-5/10');
    assert.equal(response.headers.get('content-length'), '4');
    assert.equal(response.headers.get('content-type'), 'video/mp4');
    assert.equal(await response.text(), '2345');

    const missing = await fetch(`${server.baseUrl}/api/media/not-in-history`);
    assert.equal(missing.status, 400);
    assert.match(await missing.text(), /not in AniDL history/i);
  } finally {
    await server.close();
    await rm(tempRoot, { recursive: true, force: true });
  }
});
