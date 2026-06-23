import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFormatArgs,
  normalizeAudioFormat,
  normalizeVideoFormat
} from './output-formats.js';

test('normalizes output formats to Apple-friendly defaults', () => {
  assert.equal(normalizeVideoFormat(undefined), 'mp4');
  assert.equal(normalizeVideoFormat('bogus'), 'mp4');
  assert.equal(normalizeAudioFormat(undefined), 'mp3');
  assert.equal(normalizeAudioFormat('bogus'), 'mp3');
});

test('accepts Apple and common archive output formats', () => {
  assert.equal(normalizeVideoFormat('mov'), 'mov');
  assert.equal(normalizeVideoFormat('mkv'), 'mkv');
  assert.equal(normalizeVideoFormat('webm'), 'webm');
  assert.equal(normalizeAudioFormat('m4a'), 'm4a');
  assert.equal(normalizeAudioFormat('aac'), 'aac');
  assert.equal(normalizeAudioFormat('alac'), 'alac');
  assert.equal(normalizeAudioFormat('flac'), 'flac');
  assert.equal(normalizeAudioFormat('wav'), 'wav');
  assert.equal(normalizeAudioFormat('opus'), 'opus');
});

test('builds video args for the selected container', () => {
  const args = buildFormatArgs({
    mode: 'video',
    quality: 1080,
    videoFormat: 'mov',
    audioFormat: 'mp3'
  });

  assert.equal(args[args.indexOf('--merge-output-format') + 1], 'mov');
  assert.equal(args[args.indexOf('--remux-video') + 1], 'mov');
  assert.match(args[args.indexOf('--format') + 1], /\[height<=1080\]/);
});

test('builds audio args for the selected codec/container', () => {
  const args = buildFormatArgs({
    mode: 'audio',
    quality: 'best',
    videoFormat: 'mp4',
    audioFormat: 'alac'
  });

  assert.equal(args[args.indexOf('--audio-format') + 1], 'alac');
  assert.match(args[args.indexOf('--format') + 1], /^ba/);
  assert.ok(args.includes('--extract-audio'));
});
