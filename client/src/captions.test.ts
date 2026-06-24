import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { estimateWhisperCaptionCost, findActiveCaption } from './captions';
import type { CaptionTrack } from './types';

const track: CaptionTrack = {
  id: 'history-1',
  historyId: 'history-1',
  model: 'whisper-1',
  generatedAt: '2026-06-23T00:00:00.000Z',
  durationSeconds: 4,
  text: 'Hello world again',
  words: [
    { text: 'Hello', start: 0.1, end: 0.5 },
    { text: 'world', start: 0.55, end: 1.1 },
    { text: 'again', start: 2.0, end: 2.6 }
  ],
  segments: [
    {
      id: 0,
      start: 0,
      end: 1.2,
      text: 'Hello world',
      words: [
        { text: 'Hello', start: 0.1, end: 0.5 },
        { text: 'world', start: 0.55, end: 1.1 }
      ]
    },
    {
      id: 1,
      start: 1.8,
      end: 3,
      text: 'again',
      words: [{ text: 'again', start: 2.0, end: 2.6 }]
    }
  ],
  source: { filePath: '/tmp/sample.mp4', size: 10, mtimeMs: 1000 }
};

test('findActiveCaption returns the active segment and word for media time', () => {
  const active = findActiveCaption(track, 0.6);

  assert.equal(active?.segment.text, 'Hello world');
  assert.equal(active?.activeWordIndex, 1);
});

test('findActiveCaption treats word end time as exclusive', () => {
  const active = findActiveCaption(track, 0.5);

  assert.equal(active?.segment.text, 'Hello world');
  assert.equal(active?.activeWordIndex, null);
});

test('findActiveCaption returns null outside caption segments', () => {
  assert.equal(findActiveCaption(track, 1.5), null);
});

test('estimateWhisperCaptionCost uses the whisper one per-minute price', () => {
  assert.equal(estimateWhisperCaptionCost(600), '$0.06');
  assert.equal(estimateWhisperCaptionCost(3600), '$0.36');
});

test('Theater fullscreen captions are styled below the video frame', async () => {
  const [componentSource, cssSource] = await Promise.all([
    readFile(new URL('./components/theater/AmbientVideoPlayer.tsx', import.meta.url), 'utf8'),
    readFile(new URL('./theater.css', import.meta.url), 'utf8')
  ]);
  const captionRailBlock = cssSource.match(/\.theater-caption-rail\s*\{[^}]*\}/)?.[0] ?? '';

  assert.match(componentSource, /<TheaterCaptions/);
  assert.match(cssSource, /\.ambient-video-stage:fullscreen[\s\S]*\.theater-caption-rail/);
  assert.doesNotMatch(captionRailBlock, /position:\s*absolute/);
});

test('center play button does not bubble to the video frame toggle handler', async () => {
  const componentSource = await readFile(new URL('./components/theater/AmbientVideoPlayer.tsx', import.meta.url), 'utf8');

  assert.match(componentSource, /event\.stopPropagation\(\);[\s\S]*void playback\.togglePlay\(\);/);
});

test('media seeking updates React playback time immediately for caption sync', async () => {
  const hookSource = await readFile(new URL('./hooks/useMediaPlayback.ts', import.meta.url), 'utf8');

  assert.match(hookSource, /media\.currentTime = nextTime;[\s\S]*setCurrentTime\(nextTime\);/);
  assert.match(hookSource, /`anidl:theater:position:\$\{storageKey\}`/);
});
