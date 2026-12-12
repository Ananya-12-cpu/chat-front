import type { ChatMessage } from './ai-api';

// Chat history lives in this browser only.
export type Message = ChatMessage & { id: string };
export type Chat = { id: string; title: string; messages: Message[] };

const KEY = 'ai-chats';
const EMPTY: Chat[] = [];
const listeners = new Set<() => void>();
let cache: Chat[] | null = null;

function read(): Chat[] {
  try {
    const data = JSON.parse(localStorage?.getItem(KEY) ?? '[]');
    return Array.isArray(data) ? data : EMPTY;
  } catch {
    return EMPTY;
  }
}

export const chatStore = {
  subscribe(listener: () => void) {
    // Picks up changes made in other tabs
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY && e.key !== null) return;
      cache = null;
      listener();
    };
    listeners.add(listener);
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  },

  getSnapshot: (): Chat[] => (cache ??= read()),
  getServerSnapshot: (): Chat[] => EMPTY,

  update(change: (chats: Chat[]) => Chat[]) {
    cache = change(chatStore.getSnapshot());
    try {
      localStorage.setItem(KEY, JSON.stringify(cache));
    } catch {
      // Storage full or blocked: history lasts until the page is closed
    }
    listeners.forEach((listener) => listener());
  },
};
