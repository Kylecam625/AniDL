import type {
  AppSnapshot,
  AudioFormat,
  CaptionStatus,
  DownloadJob,
  DownloadMode,
  MediaMetadata,
  Settings,
  ToolHealth,
  VideoFormat
} from './types';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers
    }
  });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json() as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // Keep the HTTP fallback.
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const api = {
  bootstrap: () => request<AppSnapshot>('/api/bootstrap'),
  analyze: (url: string, force = false) => request<MediaMetadata>('/api/analyze', {
    method: 'POST',
    body: JSON.stringify({ url, force })
  }),
  download: (payload: { url: string; mode: DownloadMode; quality: number | 'best'; videoFormat: VideoFormat; audioFormat: AudioFormat }) =>
    request<DownloadJob>('/api/downloads', { method: 'POST', body: JSON.stringify(payload) }),
  pause: (id: string) => request<DownloadJob>(`/api/downloads/${id}/pause`, { method: 'POST' }),
  resume: (id: string) => request<DownloadJob>(`/api/downloads/${id}/resume`, { method: 'POST' }),
  cancel: (id: string) => request<DownloadJob>(`/api/downloads/${id}/cancel`, { method: 'POST' }),
  clearFinished: () => request<void>('/api/downloads/finished', { method: 'DELETE' }),
  clearHistory: () => request<void>('/api/history', { method: 'DELETE' }),
  captionStatus: (id: string) => request<CaptionStatus>(`/api/captions/${id}`),
  generateCaptions: (id: string) => request<CaptionStatus>(`/api/captions/${id}`, { method: 'POST' }),
  clearCaptions: (id: string) => request<CaptionStatus>(`/api/captions/${id}`, { method: 'DELETE' }),
  updateSettings: (patch: Partial<Settings>) => request<Settings>('/api/settings', {
    method: 'PATCH',
    body: JSON.stringify(patch)
  }),
  health: (refresh = false) => request<ToolHealth>(`/api/health${refresh ? '?refresh=1' : ''}`),
  openDownloads: () => request<void>('/api/system/open-downloads', { method: 'POST' }),
  openLogs: () => request<void>('/api/system/open-logs', { method: 'POST' }),
  openFile: (path: string) => request<void>('/api/system/open-file', {
    method: 'POST',
    body: JSON.stringify({ path })
  })
};
