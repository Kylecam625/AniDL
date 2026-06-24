import assert from 'node:assert/strict';
import test from 'node:test';
import type { DownloadJob, MediaMetadata } from '../types';
import { deriveVisualState, selectVisualJob } from './deriveVisualState';

const baseJob: DownloadJob = {
  id: 'job-1',
  url: 'https://www.youtube.com/watch?v=abc',
  videoId: 'abc',
  title: 'Example video',
  channel: 'Example channel',
  thumbnail: '',
  mode: 'video',
  quality: 1080,
  videoFormat: 'mp4',
  audioFormat: 'mp3',
  status: 'queued',
  progress: 0,
  downloadedBytes: 0,
  totalBytes: null,
  speedBytesPerSecond: 0,
  etaSeconds: null,
  filePath: null,
  error: null,
  createdAt: '2026-06-23T00:00:00.000Z',
  startedAt: null,
  completedAt: null,
  speedHistory: []
};

const metadata: MediaMetadata = {
  id: 'abc',
  url: 'https://www.youtube.com/watch?v=abc',
  title: 'Example video',
  channel: 'Example channel',
  channelVerified: false,
  thumbnail: '',
  durationSeconds: 120,
  viewCount: null,
  uploadDate: null,
  description: '',
  qualities: [],
  estimatedAudioBytes: null,
  isLive: false
};

function job(status: DownloadJob['status'], overrides: Partial<DownloadJob> = {}): DownloadJob {
  return { ...baseJob, id: `job-${status}`, status, ...overrides };
}

test('selectVisualJob prefers active transfer states over completed history states', () => {
  const selected = selectVisualJob([
    job('completed'),
    job('queued'),
    job('downloading'),
    job('failed')
  ]);

  assert.equal(selected?.status, 'downloading');
});

test('selectVisualJob falls back to the most relevant finished state when no job is active', () => {
  assert.equal(selectVisualJob([job('completed'), job('failed')])?.status, 'failed');
  assert.equal(selectVisualJob([job('completed')])?.status, 'completed');
  assert.equal(selectVisualJob([]), null);
});

test('deriveVisualState maps analysis, metadata, and job status into one visual state', () => {
  assert.equal(deriveVisualState({ analyzing: true, metadata: null, selectedJob: null }), 'analyzing');
  assert.equal(deriveVisualState({ analyzing: false, metadata, selectedJob: null }), 'ready');
  assert.equal(deriveVisualState({ analyzing: false, metadata, selectedJob: job('queued') }), 'queued');
  assert.equal(deriveVisualState({ analyzing: false, metadata, selectedJob: job('downloading') }), 'downloading');
  assert.equal(deriveVisualState({ analyzing: false, metadata, selectedJob: job('processing') }), 'processing');
  assert.equal(deriveVisualState({ analyzing: false, metadata, selectedJob: job('paused') }), 'paused');
  assert.equal(deriveVisualState({ analyzing: false, metadata, selectedJob: job('completed') }), 'completed');
  assert.equal(deriveVisualState({ analyzing: false, metadata, selectedJob: job('failed') }), 'failed');
});

test('deriveVisualState treats cancelled jobs as nonblocking and returns the underlying stage', () => {
  assert.equal(deriveVisualState({ analyzing: false, metadata, selectedJob: job('cancelled') }), 'ready');
  assert.equal(deriveVisualState({ analyzing: false, metadata: null, selectedJob: job('cancelled') }), 'idle');
});
