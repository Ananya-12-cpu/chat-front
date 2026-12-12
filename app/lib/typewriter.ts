const TICK_MS = 50;
const MIN_CHARS_PER_TICK = 4;
const CATCH_UP_TICKS = 60; // a bigger backlog is revealed faster

// The AI can send a whole reply in under a second, too fast to see.
// This reveals the received text a little at a time.
export function createTypewriter(signal: AbortSignal, onText: (text: string) => void) {
  let received = '';
  let shown = 0;
  let ended = false;
  let resolve: (text: string) => void;
  const done = new Promise<string>((r) => (resolve = r));

  const tick = () => {
    // Stop keeps only what is already on screen
    if (signal.aborted) return resolve(received.slice(0, shown));

    const backlog = received.length - shown;
    if (backlog > 0) {
      // Timers are slowed in background tabs, so don't animate there
      shown += document.hidden
        ? backlog
        : Math.min(backlog, Math.max(MIN_CHARS_PER_TICK, Math.ceil(backlog / CATCH_UP_TICKS)));
      onText(received.slice(0, shown));
    }

    if (ended && shown === received.length) return resolve(received);
    setTimeout(tick, TICK_MS);
  };
  tick();

  return {
    push(text: string) {
      received += text;
    },
    // Call when no more text is coming; resolves with the text that was shown
    finish() {
      ended = true;
      return done;
    },
  };
}
