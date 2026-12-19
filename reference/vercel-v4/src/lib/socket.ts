import { io } from 'socket.io-client';

export const socket = io({ autoConnect: false, transports: ['websocket'], path: import.meta.env.VITE_SOCKET_PATH || '/socket.io' });

/** Emit with an acknowledgement and resolve with the server's reply. */
export function call<T = Record<string, unknown>>(event: string, payload: unknown = {}): Promise<T & { error?: string; ok?: boolean }> {
  return new Promise((resolve) => {
    socket.timeout(8000).emit(event, payload, (err: Error | null, res: T & { error?: string }) => {
      if (err) resolve({ error: 'The server did not respond. Check your connection.' } as T & { error: string });
      else resolve(res ?? ({} as T));
    });
  });
}

/** One id per browser; `?guest` gives each tab its own id so you can test multiplayer alone. */
export function getUserId(): string {
  const params = new URLSearchParams(location.search);
  const store = params.has('guest') ? sessionStorage : localStorage;
  let id = '';
  try {
    id = store.getItem('cc_user_id') ?? '';
    if (!id) {
      id = 'u-' + Math.random().toString(36).slice(2, 12);
      store.setItem('cc_user_id', id);
    }
  } catch {
    id = 'u-' + Math.random().toString(36).slice(2, 12);
  }
  return id;
}
