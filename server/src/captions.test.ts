import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  CaptionCache,
  CaptionService,
  isCaptionTrackFresh,
  mergeVerboseTranscriptionChunks
} from './captions.js';
import type { HistoryItem } from './types.js';

const historyItem: HistoryItem = {
  id: 'history-1',
  videoId: 'abc123',
  title: 'Caption sample',
  channel: 'Channel',
  thumbnail: '',
  mode: 'video',
  quality: 1080,
  videoFormat: 'mp4',
  audioFormat: 'mp3',
  filePath: '/tmp/caption-sample.mp4',
  bytes: 1024,
  completedAt: '2026-06-23T00:00:00.000Z'
};
const testFilePath = fileURLToPath(import.meta.url);

test('mergeVerboseTranscriptionChunks offsets words and assigns words to segments', () => {
  const merged = mergeVerboseTranscriptionChunks([
    {
      offsetSeconds: 0,
      result: {
        text: 'Hello world',
        words: [
          { word: 'Hello', start: 0.1, end: 0.4 },
          { word: 'world', start: 0.45, end: 0.9 }
        ],
        segments: [{ id: 0, start: 0, end: 1, text: 'Hello world' }]
      }
    },
    {
      offsetSeconds: 600,
      result: {
        text: 'Again',
        words: [{ word: 'Again', start: 0.2, end: 0.75 }],
        segments: [{ id: 0, start: 0, end: 1, text: 'Again' }]
      }
    }
  ]);

  assert.equal(merged.text, 'Hello world Again');
  assert.deepEqual(merged.words.map(word => word.start), [0.1, 0.45, 600.2]);
  assert.deepEqual(merged.segments.map(segment => segment.start), [0, 600]);
  assert.deepEqual(merged.segments[0]?.words.map(word => word.text), ['Hello', 'world']);
  assert.deepEqual(merged.segments[1]?.words.map(word => word.text), ['Again']);
});

test('CaptionCache returns only fresh cached tracks for the same source file', async () => {
  const tempRoot = await mkdtemp(path.join(tmpdir(), 'anidl-caption-cache-'));
  const mediaPath = path.join(tempRoot, 'sample.mp4');
  await writeFile(mediaPath, 'media');
  const item = { ...historyItem, filePath: mediaPath };
  const cache = new CaptionCache(path.join(tempRoot, 'captions'));
  const source = { filePath: mediaPath, size: 5, mtimeMs: 1000 };
  const track = {
    id: 'history-1',
    historyId: 'history-1',
    model: 'whisper-1' as const,
    generatedAt: '2026-06-23T00:00:00.000Z',
    durationSeconds: 1,
    text: 'Hello',
    segments: [{ id: 0, start: 0, end: 1, text: 'Hello', words: [{ text: 'Hello', start: 0, end: 1 }] }],
    words: [{ text: 'Hello', start: 0, end: 1 }],
    source
  };

  try {
    await cache.write(track);

    assert.equal(isCaptionTrackFresh(track, item, source), true);
    assert.equal(isCaptionTrackFresh(track, item, { ...source, size: 6 }), false);
    assert.equal((await cache.readFresh(item, source))?.text, 'Hello');
    assert.equal(await cache.readFresh(item, { ...source, mtimeMs: 1001 }), null);
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test('CaptionService fails cleanly when OPENAI_API_KEY is missing', async () => {
  const service = new CaptionService({
    store: { history: [{ ...historyItem, filePath: testFilePath }] },
    cache: new CaptionCache(path.join(tmpdir(), 'anidl-caption-missing-key')),
    ffmpegPath: async () => '/usr/bin/ffmpeg',
    env: {}
  });

  const status = await service.start('history-1');

  assert.equal(status.status, 'failed');
  assert.match(status.error ?? '', /OPENAI_API_KEY/);
});

test('CaptionService refuses media items outside history', async () => {
  const service = new CaptionService({
    store: { history: [] },
    cache: new CaptionCache(path.join(tmpdir(), 'anidl-caption-empty')),
    ffmpegPath: async () => '/usr/bin/ffmpeg',
    env: {}
  });

  await assert.rejects(() => service.getStatus('missing'), /not in AniDL history/i);
});
