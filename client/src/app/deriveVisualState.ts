import type { DownloadJob, MediaMetadata } from '../types';

export type VisualState =
  | 'idle'
  | 'analyzing'
  | 'ready'
  | 'queued'
  | 'downloading'
  | 'processing'
  | 'paused'
  | 'completed'
  | 'failed';

interface VisualStateInput {
  analyzing: boolean;
  metadata: MediaMetadata | null;
  selectedJob: DownloadJob | null;
}

const visualJobPriority: DownloadJob['status'][] = [
  'downloading',
  'processing',
  'paused',
  'queued',
  'failed',
  'completed'
];

export function selectVisualJob(jobs: DownloadJob[]): DownloadJob | null {
  for (const status of visualJobPriority) {
    const found = jobs.find(job => job.status === status);
    if (found) return found;
  }
  return null;
}

export function deriveVisualState({ analyzing, metadata, selectedJob }: VisualStateInput): VisualState {
  if (analyzing) return 'analyzing';

  switch (selectedJob?.status) {
    case 'queued':
    case 'downloading':
    case 'processing':
    case 'paused':
    case 'completed':
    case 'failed':
      return selectedJob.status;
    case 'cancelled':
    case undefined:
      return metadata ? 'ready' : 'idle';
  }
}
