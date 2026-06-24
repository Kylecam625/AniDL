import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const hookSourceUrl = new URL('./useVideoAmbient.ts', import.meta.url);
const theaterCssUrl = new URL('../theater.css', import.meta.url);

test('video ambient hook does not sample video frames for aura colors', async () => {
  const source = await readFile(hookSourceUrl, 'utf8');

  assert.doesNotMatch(source, /drawImage|getImageData|requestVideoFrameCallback|averageRegion|smoothColor|enrichColor/);
});

test('video ambient CSS uses the fixed red blue purple and yellow aura palette', async () => {
  const source = await readFile(theaterCssUrl, 'utf8');

  assert.match(source, /--ambient-top:\s*255 49 87;/);
  assert.match(source, /--ambient-right:\s*48 136 255;/);
  assert.match(source, /--ambient-bottom:\s*124 72 255;/);
  assert.match(source, /--ambient-left:\s*255 214 92;/);
  assert.match(source, /@keyframes theater-aura-edge-walk/);
  assert.match(source, /0%, 100%\s*\{ left: 50%; top: -8%;/);
  assert.match(source, /25%\s*\{ left: 108%; top: 50%;/);
  assert.match(source, /50%\s*\{ left: 50%; top: 108%;/);
  assert.match(source, /75%\s*\{ left: -8%; top: 50%;/);
  assert.match(source, /prefers-reduced-motion:\s*reduce[\s\S]*animation:\s*none !important;/);
});
