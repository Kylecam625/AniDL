import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import type { CaptionStatus } from '../types';

function missingStatus(id: string): CaptionStatus {
  return { id, status: 'missing' };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function useCaptions(itemId: string, socketStatus?: CaptionStatus): {
  status: CaptionStatus;
  loading: boolean;
  generate: () => Promise<void>;
  clear: () => Promise<void>;
} {
  const [status, setStatus] = useState<CaptionStatus>(() => missingStatus(itemId));
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setStatus(missingStatus(itemId));
    setLoading(true);

    api.captionStatus(itemId)
      .then(next => {
        if (!cancelled) setStatus(next);
      })
      .catch(error => {
        if (!cancelled) setStatus({ id: itemId, status: 'failed', error: errorMessage(error) });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [itemId]);

  useEffect(() => {
    if (socketStatus?.id === itemId) setStatus(socketStatus);
  }, [itemId, socketStatus]);

  useEffect(() => {
    if (status.status !== 'generating') return;
    let cancelled = false;
    const timer = window.setInterval(() => {
      api.captionStatus(itemId)
        .then(next => {
          if (!cancelled) setStatus(next);
        })
        .catch(error => {
          if (!cancelled) setStatus({ id: itemId, status: 'failed', error: errorMessage(error) });
        });
    }, 2_000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [itemId, status.status]);

  const generate = useCallback(async () => {
    setLoading(true);
    setStatus({ id: itemId, status: 'generating', progress: 0 });
    try {
      setStatus(await api.generateCaptions(itemId));
    } catch (error) {
      setStatus({ id: itemId, status: 'failed', error: errorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [itemId]);

  const clear = useCallback(async () => {
    setLoading(true);
    try {
      setStatus(await api.clearCaptions(itemId));
    } catch (error) {
      setStatus({ id: itemId, status: 'failed', error: errorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [itemId]);

  return useMemo(() => ({ status, loading, generate, clear }), [clear, generate, loading, status]);
}
