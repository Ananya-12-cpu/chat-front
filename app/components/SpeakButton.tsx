import { useEffect, useState, useSyncExternalStore, type MouseEvent } from 'react';
import { AudioLines } from 'lucide-react';
import { readableText, speech } from '../lib/speech';

// Reads one reply aloud; click again to stop
export default function SpeakButton({ id }: { id: string }) {
  const supported = useSyncExternalStore(speech.subscribe, speech.isSupported, () => false);
  const speaking = useSyncExternalStore(
    speech.subscribe,
    () => speech.getSpeakingId() === id,
    () => false,
  );
  const talking = useSyncExternalStore(speech.subscribe, speech.isTalking, () => false);
  const [failed, setFailed] = useState(false);

  // Stop when this reply leaves the screen (chat switched or deleted)
  useEffect(
    () => () => {
      if (speech.getSpeakingId() === id) speech.stop();
    },
    [id],
  );

  if (!supported) return null;

  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (speaking) return speech.stop();
    setFailed(false);
    const reply = e.currentTarget.closest('[data-reply]')?.querySelector('.markdown');
    if (reply) speech.speak(id, readableText(reply), () => setFailed(true));
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-1 flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs text-muted outline-none transition-colors hover:bg-raised hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
    >
      {speaking ? (
        // Pulses while the voice loads, then the bars move like a sound wave
        <AudioLines
          aria-hidden="true"
          className={`size-4 shrink-0 text-accent ${
            talking ? 'sound-bars sound-bars-talking' : 'animate-pulse'
          }`}
        />
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4 shrink-0"
        >
          <path d="M4 9v6h4l5 4V5L8 9zM17 9a4.5 4.5 0 0 1 0 6" />
        </svg>
      )}
      <span aria-live="polite">
        {speaking ? 'Stop reading' : failed ? 'Could not read aloud' : 'Read aloud'}
      </span>
    </button>
  );
}
