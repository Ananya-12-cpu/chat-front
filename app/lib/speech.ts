// Text-to-speech using the browser's Web Speech API. One reply is read at a time.

const listeners = new Set<() => void>();
let speakingId: string | null = null;
let talking = false; // true once sound has started; voices can take a moment to load
// Utterances being read. Holding them also stops Chrome from dropping their events.
let queue: SpeechSynthesisUtterance[] = [];

function notify() {
  listeners.forEach((listener) => listener());
}

function setSpeaking(id: string | null) {
  speakingId = id;
  talking = false;
  notify();
}

// What a listener should hear for a rendered reply: no Markdown symbols, no code
export function readableText(reply: Element): string {
  const copy = reply.cloneNode(true) as Element;
  copy.querySelectorAll('pre').forEach((el) => el.replaceWith('\nCode block skipped.\n'));
  copy.querySelectorAll('th, td').forEach((el) => el.append(', '));
  copy.querySelectorAll('p, li, tr, h1, h2, h3, h4, h5, h6').forEach((el) => el.append('\n'));
  return copy.textContent ?? '';
}

// One piece per sentence or line. Some voices cut out on long text, so cap each at 200 characters.
function toSentences(text: string): string[] {
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'sentence' });
  return Array.from(segmenter.segment(text))
    .flatMap(({ segment }) => segment.match(/.{1,200}(\s|$)|.{1,200}/g) ?? [])
    .map((piece) => piece.trim())
    .filter(Boolean);
}

function stop() {
  if (speakingId === null) return;
  queue = []; // first, so events fired by cancel() are ignored
  window.speechSynthesis.cancel();
  setSpeaking(null);
}

function speak(id: string, text: string, onError: () => void) {
  stop();
  queue = toSentences(text).map((sentence) => new SpeechSynthesisUtterance(sentence));
  const last = queue.at(-1);
  if (!last) return;

  last.onend = () => {
    if (queue.includes(last)) setSpeaking(null);
  };
  setSpeaking(id);

  for (const utterance of queue) {
    utterance.onstart = () => {
      if (!queue.includes(utterance) || talking) return;
      talking = true;
      notify();
    };
    utterance.onerror = () => {
      if (!queue.includes(utterance)) return;
      stop();
      onError();
    };
    window.speechSynthesis.speak(utterance); // the browser plays them in order
  }
}

// Browsers keep talking after a reload unless told to stop
if (typeof window !== 'undefined') window.addEventListener('pagehide', stop);

export const speech = {
  speak,
  stop,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSpeakingId: () => speakingId,
  isTalking: () => talking,
  isSupported: () => 'speechSynthesis' in window,
};
