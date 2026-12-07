'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ApiError, streamReply } from './lib/ai-api';
import { chatStore, type Chat, type Message } from './lib/chat-store';
import Markdown from './components/Markdown';

export default function AiChatPage() {
  const chats = useSyncExternalStore(
    chatStore.subscribe,
    chatStore.getSnapshot,
    chatStore.getServerSnapshot,
  );

  const [selectedId, setSelectedId] = useState<string | null>(null); // null = unsaved new chat
  const [pending, setPending] = useState<Message[]>([]); // the exchange being streamed
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState('');
  const [showSidebar, setShowSidebar] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const saved = chats.find((c) => c.id === selectedId)?.messages ?? [];
  const messages = [...saved, ...pending];

  // Cancel any in-flight reply when leaving the page
  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [selectedId, pending]);

  const openChat = (id: string | null) => {
    setSelectedId(id);
    setError('');
    setShowSidebar(false);
  };

  const deleteChat = (chat: Chat) => {
    if (!window.confirm(`Delete "${chat.title}"?`)) return;
    chatStore.update((list) => list.filter((c) => c.id !== chat.id));
    if (selectedId === chat.id) openChat(null);
  };

  const send = async () => {
    const content = input.trim();
    if (!content || streaming) return;

    const abort = new AbortController();
    abortRef.current = abort;
    const chatId = selectedId ?? crypto.randomUUID();
    const question: Message = { id: crypto.randomUUID(), role: 'user', content };
    const answer: Message = { id: crypto.randomUUID(), role: 'assistant', content: '' };
    let reply = '';
    let failed = false;

    setSelectedId(chatId);
    setStreaming(true);
    setError('');
    setInput('');
    setPending([question, answer]);

    try {
      await streamReply([...saved, question], abort.signal, (text) => {
        reply += text;
        setPending([question, { ...answer, content: reply }]);
      });
    } catch (err) {
      if (!abort.signal.aborted) {
        failed = true;
        setError(err instanceof ApiError ? err.message : 'Could not reach the server.');
      }
    }

    if (failed && !reply) {
      // Nothing came back: restore the draft so it can be sent again
      setInput(content);
      if (!selectedId) setSelectedId(null);
    } else {
      // Keeps partial replies after Stop or a dropped connection
      const added = reply ? [question, { ...answer, content: reply }] : [question];
      chatStore.update((list) => {
        const current = list.find((c) => c.id === chatId) ?? {
          id: chatId,
          title: content.replace(/\s+/g, ' ').slice(0, 60),
          messages: [],
        };
        return [
          { ...current, messages: [...current.messages, ...added] },
          ...list.filter((c) => c.id !== chatId),
        ];
      });
    }
    setPending([]);
    setStreaming(false);
  };

  return (
    <div className="flex h-dvh overflow-hidden bg-zinc-50 dark:bg-zinc-950">
      <aside
        className={`${showSidebar ? 'flex' : 'hidden'} sm:flex w-full sm:w-72 flex-shrink-0 flex-col border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900`}
      >
        <div className="px-4 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">AI Chat</h1>
        </div>

        <div className="p-3">
          <button
            onClick={() => openChat(null)}
            disabled={streaming}
            className="w-full py-2 rounded-xl bg-violet-500 hover:bg-violet-600 disabled:opacity-40 text-white text-sm font-medium transition-colors"
          >
            New chat
          </button>
        </div>

        <ul className="flex-1 overflow-y-auto px-2 pb-3 space-y-1">
          {chats.map((c) => (
            <li
              key={c.id}
              className={`flex items-center rounded-lg ${
                selectedId === c.id
                  ? 'bg-violet-50 dark:bg-violet-950/30'
                  : 'hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <button
                onClick={() => openChat(c.id)}
                disabled={streaming}
                className="flex-1 min-w-0 truncate px-3 py-2 text-left text-sm text-zinc-800 dark:text-zinc-100"
              >
                {c.title}
              </button>
              <button
                onClick={() => deleteChat(c)}
                disabled={streaming}
                aria-label={`Delete ${c.title}`}
                className="px-3 py-2 text-zinc-400 hover:text-red-500 disabled:opacity-40"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <main className={`${showSidebar ? 'hidden' : 'flex'} sm:flex flex-1 min-w-0 flex-col`}>
        <div className="sm:hidden px-4 py-3 border-b border-zinc-200 dark:border-zinc-800">
          <button onClick={() => setShowSidebar(true)} className="text-sm text-violet-500">
            Chats
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-6">
          <div className="mx-auto max-w-3xl space-y-4">
            {messages.length === 0 && (
              <p className="pt-24 text-center text-zinc-500">Ask anything to start a new chat.</p>
            )}
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`min-w-0 max-w-[85%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words ${
                    m.role === 'user'
                      ? 'bg-violet-500 text-white rounded-br-md whitespace-pre-wrap'
                      : 'bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 shadow-sm rounded-bl-md'
                  }`}
                >
                  {m.role === 'user' ? (
                    m.content
                  ) : m.content ? (
                    <Markdown text={m.content} />
                  ) : (
                    <span className="text-zinc-400">Thinking…</span>
                  )}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>
        </div>

        <div className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="mx-auto max-w-3xl"
          >
            {error && (
              <p role="alert" className="mb-2 text-sm text-red-500">
                {error}
              </p>
            )}
            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={2}
                maxLength={4000}
                aria-label="Message"
                placeholder="Message the assistant…"
                className="flex-1 resize-none rounded-2xl bg-zinc-100 dark:bg-zinc-800 px-4 py-2.5 text-sm text-zinc-900 dark:text-zinc-50 placeholder-zinc-400 outline-none focus:ring-2 focus:ring-violet-500"
              />
              {streaming ? (
                <button
                  key="stop"
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="px-4 py-2.5 rounded-xl bg-zinc-800 dark:bg-zinc-200 text-white dark:text-zinc-900 text-sm font-medium"
                >
                  Stop
                </button>
              ) : (
                <button
                  key="send"
                  type="submit"
                  disabled={!input.trim()}
                  className="px-4 py-2.5 rounded-xl bg-violet-500 hover:bg-violet-600 disabled:opacity-40 text-white text-sm font-medium"
                >
                  Send
                </button>
              )}
            </div>
            <p className="mt-1.5 text-xs text-zinc-400">AI can make mistakes. Check important information.</p>
          </form>
        </div>
      </main>
    </div>
  );
}
