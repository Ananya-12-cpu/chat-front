const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export type ChatMessage = { role: 'user' | 'assistant'; content: string };

type StreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'done' }
  | { type: 'error'; error: string };

export class ApiError extends Error {}

// Sends the conversation and reports the reply as it streams in.
// EventSource can't POST, so we parse SSE here.
export async function streamReply(
  messages: ChatMessage[],
  signal: AbortSignal,
  onText: (text: string) => void,
): Promise<void> {
  const res = await fetch(`${API_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: messages.slice(-30).map(({ role, content }) => ({ role, content })),
    }),
    signal,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new ApiError(data?.error ?? 'Request failed');
  }

  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  let finished = false;

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const raw of events) {
      if (!raw.startsWith('data: ')) continue;
      const event = JSON.parse(raw?.slice(6)) as StreamEvent;
      if (event.type === 'error') throw new ApiError(event.error);
      if (event.type === 'done') finished = true;
      else onText(event.text);
    }
  }

  if (!finished) throw new ApiError('The connection dropped before the reply finished.');
}
