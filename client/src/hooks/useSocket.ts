import { useEffect, useRef, useState } from 'react';

export type SocketState = 'connecting' | 'open' | 'closed';

export function useSocket(onMessage: (type: string, payload: unknown) => void): SocketState {
  const callback = useRef(onMessage);
  const [state, setState] = useState<SocketState>('connecting');
  callback.current = onMessage;

  useEffect(() => {
    let socket: WebSocket | null = null;
    let retryTimer: number | null = null;
    let attempts = 0;
    let stopped = false;

    const connect = () => {
      if (stopped) return;
      setState('connecting');
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      socket = new WebSocket(`${protocol}//${window.location.host}/ws`);
      socket.onopen = () => {
        attempts = 0;
        setState('open');
      };
      socket.onmessage = event => {
        try {
          const data = JSON.parse(event.data) as { type: string; payload: unknown };
          callback.current(data.type, data.payload);
        } catch {
          // Ignore malformed server events.
        }
      };
      socket.onclose = () => {
        setState('closed');
        if (!stopped) {
          attempts += 1;
          retryTimer = window.setTimeout(connect, Math.min(10_000, 700 * 2 ** attempts));
        }
      };
      socket.onerror = () => socket?.close();
    };

    connect();
    return () => {
      stopped = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      socket?.close();
    };
  }, []);

  return state;
}
