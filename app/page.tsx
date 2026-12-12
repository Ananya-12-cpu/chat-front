'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ApiError, streamReply } from './lib/ai-api';
import { chatStore, type Chat, type Message } from './lib/chat-store';
import { createTypewriter } from './lib/typewriter';
import Markdown from './components/Markdown';
import CopyButton from './components/CopyButton';
import MessageEditor from './components/MessageEditor';
import PdfButton from './components/PdfButton';
import SpeakButton from './components/SpeakButton';
import SpeakingIndicator from './components/SpeakingIndicator';
import ThemeToggle from './components/ThemeToggle';

const focusRing =
  'outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const iconButton = `grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-raised hover:text-foreground disabled:pointer-events-none disabled:opacity-40 ${focusRing}`;
const primaryButton = `flex h-9 items-center gap-2 rounded-lg gradient-fill px-4 text-sm font-medium text-on-accent shadow-md transition-[opacity,transform,filter] hover:brightness-110 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-35 ${focusRing}`;
const suggestions = [
  'Explain a concept in simple terms',
  'Help me write an email',
  'Give me ideas for a weekend project',
  'Help me debug a piece of code',
];

const icons = {
  menu: 'M4 7h16M4 12h16M4 17h10',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  trash: 'M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3',
  send: 'M12 19V5M6 11l6-6 6 6',
  stop: 'M7 7h10v10H7z',
  chat: 'M5 5h14v11H10l-5 4z',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
};

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4.5 shrink-0"
    >
      <path d={icons[name]} />
    </svg>
  );
}

// Four accent tones, defined in globals.css
const tones = ['tone-blue', 'tone-teal', 'tone-coral', 'tone-amber'];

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
  const [showHistory, setShowHistory] = useState(false);
  // The sent message being edited, and the text its editor starts with
  const [editing, setEditing] = useState<{ id: string; draft: string } | null>(null);
  // While an edit streams, how many saved messages stay on screen
  const [keep, setKeep] = useState<number | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const saved = chats.find((c) => c.id === selectedId)?.messages ?? [];
  const messages = [...saved.slice(0, keep ?? saved.length), ...pending];

  // Cancel any in-flight reply when leaving the page
  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [selectedId, pending, showHistory]);

  // Keep the cursor in the message box so the user can just type
  useEffect(() => {
    if (!showHistory) inputRef.current?.focus();
  }, [selectedId, showHistory]);

  // Escape closes the history drawer on small screens
  useEffect(() => {
    if (!showHistory) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowHistory(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showHistory]);

  const openChat = (id: string | null) => {
    setSelectedId(id);
    setEditing(null);
    setError('');
    setShowHistory(false);
  };

  const deleteChat = (chat: Chat) => {
    if (!window.confirm(`Delete "${chat.title}"?`)) return;
    chatStore.update((list) => list.filter((c) => c.id !== chat.id));
    if (selectedId === chat.id) {
      setSelectedId(null); // the history list stays open
      setEditing(null);
      setError('');
    }
  };

  // With editId, the new message replaces that one and everything after it
  const send = async (text: string, editId?: string) => {
    const content = text.trim();
    if (!content || streaming) return;
    const editIndex = saved.findIndex((m) => m.id === editId);
    if (editId && editIndex === -1) return;
    const history = editId ? saved.slice(0, editIndex) : saved;

    const abort = new AbortController();
    abortRef.current = abort;
    const chatId = selectedId ?? crypto.randomUUID();
    const question: Message = { id: crypto.randomUUID(), role: 'user', content };
    const answer: Message = { id: crypto.randomUUID(), role: 'assistant', content: '' };
    let failed = false;

    setSelectedId(chatId);
    setStreaming(true);
    setError('');
    setEditing(null);
    if (editId) setKeep(editIndex);
    else setInput('');
    setPending([question, answer]);

    const typewriter = createTypewriter(abort.signal, (content) => {
      setPending([question, { ...answer, content }]);
    });

    try {
      await streamReply([...history, question], abort.signal, typewriter.push);
    } catch (err) {
      if (!abort.signal.aborted) {
        failed = true;
        setError(err instanceof ApiError ? err.message : 'Could not reach the server.');
      }
    }

    const reply = await typewriter.finish();

    if (editId && !reply) {
      // Failed or stopped before a reply: keep the old messages and reopen the editor
      setEditing({ id: editId, draft: content });
    } else if (failed && !reply) {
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
        const at = current.messages.findIndex((m) => m.id === editId);
        const before = at === -1 ? current.messages : current.messages.slice(0, at);
        return [
          {
            ...current,
            // Editing the first message renames the chat too
            title: at === 0 ? content.replace(/\s+/g, ' ').slice(0, 60) : current.title,
            messages: [...before, ...added],
          },
          ...list.filter((c) => c.id !== chatId),
        ];
      });
    }
    setPending([]);
    setKeep(null);
    setStreaming(false);
  };

  const title =
    chats.find((c) => c.id === selectedId)?.title ?? pending[0]?.content ?? 'New chat';

  return (
    <div className="aurora flex h-dvh w-full overflow-hidden">
      {showHistory && (
        <button
          type="button"
          aria-label="Close history"
          onClick={() => setShowHistory(false)}
          className="fixed inset-0 z-10 bg-black/40 md:hidden"
        />
      )}

      <aside
        aria-label="Chat history"
        className={`ink-panel fixed inset-y-0 left-0 z-20 flex w-72 shrink-0 flex-col border-r border-line text-foreground shadow-2xl transition-[translate,visibility] duration-300 ease-out-soft md:visible md:static md:translate-x-0 md:shadow-none ${
          showHistory ? 'visible translate-x-0' : 'invisible -translate-x-full'
        }`}
      >
        <div className="flex h-20 shrink-0 items-center gap-3 pl-5 pr-3">
          <span
            aria-hidden="true"
            className="gradient-fill grid size-11 shrink-0 place-items-center rounded-2xl text-on-accent shadow-lg ring-1 ring-white/30"
          >
            <Icon name="chat" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-serif text-xl font-semibold leading-tight">AI Chat</h1>
            <p className="text-xs text-muted">Your writing and code helper</p>
          </div>
          <button
            type="button"
            onClick={() => setShowHistory(false)}
            aria-label="Close history"
            className={`${iconButton} md:hidden`}
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="px-4">
          <button
            type="button"
            onClick={() => openChat(null)}
            disabled={streaming}
            className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white text-sm font-semibold text-blue-950 shadow-lg shadow-black/25 transition-[background-color,transform] hover:bg-blue-100 active:scale-[0.98] disabled:opacity-40 ${focusRing}`}
          >
            <Icon name="plus" />
            New chat
          </button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          <div className="flex items-center justify-between px-2 pb-3 pt-6">
            <h2 className="text-sm font-medium text-secondary">History</h2>
            {chats.length > 0 && (
              <span className="rounded-full bg-raised px-2 py-0.5 text-xs tabular-nums text-secondary">
                {chats.length}
              </span>
            )}
          </div>
          {chats.length === 0 ? (
            <div className="mx-1 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line px-4 py-8 text-center text-muted">
              <Icon name="chat" />
              <p className="text-sm">No saved chats yet</p>
              <p className="text-xs">Send a message and it will show up here</p>
            </div>
          ) : (
            <ul className="space-y-1">
              {chats.map((c) => (
                <li
                  key={c.id}
                  className={`${tones[c.id.charCodeAt(0) % tones.length]} group flex items-center rounded-xl border pr-1 transition-colors ${
                    selectedId === c.id
                      ? 'border-line bg-raised shadow-md shadow-black/20'
                      : 'border-transparent text-secondary hover:bg-card'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openChat(c.id)}
                    disabled={streaming}
                    aria-current={selectedId === c.id ? 'page' : undefined}
                    className={`flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 text-left disabled:opacity-50 ${focusRing}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`grid size-9 shrink-0 place-items-center rounded-lg ${
                        selectedId === c.id
                          ? 'bg-(--tone) text-blue-950'
                          : 'bg-(--tone)/20 text-(--tone)'
                      }`}
                    >
                      <Icon name="chat" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{c.title}</span>
                      <span className="block text-xs text-muted">
                        {c.messages.length} {c.messages.length === 1 ? 'message' : 'messages'}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteChat(c)}
                    disabled={streaming}
                    aria-label={`Delete ${c.title}`}
                    className={`grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-[opacity,background-color] hover:bg-raised hover:text-danger focus-visible:opacity-100 disabled:invisible md:opacity-0 md:group-hover:opacity-100 ${focusRing}`}
                  >
                    <Icon name="trash" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </nav>

        <div className="m-3 flex items-center gap-3 rounded-xl border border-line bg-card px-3 py-3 text-xs text-secondary">
          <span aria-hidden="true" className="text-(--teal)">
            <Icon name="lock" />
          </span>
          <p>Chats are saved in this browser only</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-3 md:px-6">
          <button
            type="button"
            onClick={() => setShowHistory(true)}
            disabled={streaming}
            aria-label="Open history"
            aria-expanded={showHistory}
            className={`${iconButton} md:hidden`}
          >
            <Icon name="menu" />
          </button>
          <p className="min-w-0 flex-1 truncate text-sm text-secondary">{title}</p>
          <ThemeToggle className={iconButton} />
          <button
            type="button"
            onClick={() => openChat(null)}
            disabled={streaming}
            aria-label="New chat"
            className={`${iconButton} md:hidden`}
          >
            <Icon name="plus" />
          </button>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-8 md:px-8">
            {messages.length === 0 ? (
              <div className="my-auto">
                <h2 className="pb-1 font-serif text-4xl leading-tight tracking-tight md:text-5xl">
                  What are you working on?
                </h2>
                <p className="mt-3 text-secondary">
                  Write your own message, or start from one of these
                </p>
                <ul className="mt-8 grid gap-3 sm:grid-cols-2">
                  {suggestions.map((text, i) => (
                    <li key={text} className={`${tones[i]} flex`}>
                      <button
                        type="button"
                        onClick={() => {
                          setInput(text);
                          inputRef.current?.focus();
                        }}
                        className={`tone-card flex w-full items-center gap-3 rounded-2xl border p-3 text-left sm:flex-col sm:items-start sm:gap-4 sm:p-4 transition-all ${focusRing}`}
                      >
                        <span className="tone-badge shrink-0">
                          {i + 1}
                        </span>
                        <span className="text-[15px]">{text}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div>
                {messages.map((m, i) => {
                  const number = messages.slice(0, i + 1).filter((x) => x.role === 'user').length;
                  const tone = tones[Math.max(number - 1, 0) % tones.length];
                  if (m.role === 'user') {
                    // Short questions read as entry headings; long or pasted text stays plain
                    const heading = m.content.length <= 160 && !m.content.includes('\n');
                    return (
                      <div
                        key={m.id}
                        className={`${tone} entry group mt-10 flex items-start first:mt-0`}
                      >
                        <span
                          aria-hidden="true"
                          className="flex w-8 shrink-0 justify-start pt-3 md:w-12"
                        >
                          <span className="tone-badge">{number}</span>
                        </span>
                        {editing?.id === m.id ? (
                          <MessageEditor
                            initialText={editing.draft}
                            replacesLater={i < messages.length - 2}
                            onCancel={() => {
                              setEditing(null);
                              setError('');
                              inputRef.current?.focus();
                            }}
                            onSubmit={(text) => send(text, m.id)}
                          />
                        ) : (
                          <div className="min-w-0 flex-1">
                            <h2
                              className={`tone-question whitespace-pre-wrap break-words rounded-xl px-4 py-2.5 md:px-6 ${
                                heading
                                  ? 'font-serif text-2xl leading-snug'
                                  : 'text-[15px] font-medium leading-7'
                              }`}
                            >
                              <span className="sr-only">You: </span>
                              {m.content}
                            </h2>
                            {!streaming && (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => setEditing({ id: m.id, draft: m.content })}
                                  aria-label="Edit message"
                                  title="Edit message"
                                  className={`${iconButton} focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100`}
                                >
                                  <Icon name="edit" />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  }
                  return (
                    <div
                      key={m.id}
                      data-reply
                      className={`${tone} tone-answer ml-8 min-w-0 break-words border-l-2 pl-4 pt-3 leading-7 md:ml-12 md:pl-6`}
                    >
                      {m.content ? (
                        <Markdown text={m.content} animate={pending.some((p) => p.id === m.id)} />
                      ) : (
                        <span role="status" className="block animate-pulse text-muted">
                          Thinking…
                        </span>
                      )}
                      {/* Only once the reply has finished streaming */}
                      {m.content && !pending.some((p) => p.id === m.id) && (
                        <div className="entry flex flex-wrap gap-1">
                          <CopyButton text={m.content} />
                          <SpeakButton id={m.id} />
                          <PdfButton
                            question={messages[i - 1]?.role === 'user' ? messages[i - 1].content : ''}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>
            )}
          </div>
        </main>

        <SpeakingIndicator />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="mx-auto w-full max-w-3xl px-4 pb-3 md:px-8"
        >
          {error && (
            <p role="alert" className="mb-2 text-sm text-danger">
              {error}
            </p>
          )}
          <div className="rounded-2xl border-2 border-line bg-card p-2 shadow-lg shadow-accent/10 transition-colors focus-within:border-accent">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send(input);
                }
              }}
              rows={1}
              maxLength={4000}
              aria-label="Message"
              placeholder="Type a message"
              className="field-sizing-content block max-h-40 w-full resize-none bg-transparent px-2 py-2 outline-none placeholder:text-muted"
            />
            <div className="flex items-center justify-between gap-3">
              <p className="hidden items-center gap-1.5 pl-2 text-xs text-muted sm:flex">
                <kbd>Enter</kbd> to send
                <kbd className="ml-2">Shift</kbd>
                <kbd>Enter</kbd> for a new line
              </p>
              <div className="ml-auto">
                {streaming ? (
                  <button
                    key="stop"
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    className={primaryButton}
                  >
                    <Icon name="stop" />
                    Stop
                  </button>
                ) : (
                  <button
                    key="send"
                    type="submit"
                    disabled={!input.trim()}
                    className={primaryButton}
                  >
                    <Icon name="send" />
                    Send
                  </button>
                )}
              </div>
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-muted">
            AI can make mistakes. Check important information
          </p>
        </form>
      </div>
    </div>
  );
}
