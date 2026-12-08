import { useSyncExternalStore } from 'react';
import { AudioLines } from 'lucide-react';
import { speech } from '../lib/speech';

// Sound bars that dance while a reply is read aloud; click to stop
export default function SpeakingIndicator() {
  const speaking = useSyncExternalStore(
    speech.subscribe,
    () => speech.getSpeakingId() !== null,
    () => false,
  );
  const talking = useSyncExternalStore(speech.subscribe, speech.isTalking, () => false);

  if (!speaking) return null;

  return (
    // Zero height, so the page does not jump when the button appears
    <div className="relative z-[5] h-0">
      <button
        type="button"
        onClick={speech.stop}
        aria-label="Stop reading"
        title="Stop reading"
        className={`sound-bars sound-pop absolute bottom-3 right-4 grid size-16 place-items-center rounded-full border-2 border-accent bg-card text-accent outline-none transition-[scale] hover:scale-110 active:scale-95 focus-visible:ring-2 focus-visible:ring-accent md:right-8 md:size-20 ${
          talking ? 'sound-bars-talking' : ''
        }`}
      >
        <AudioLines aria-hidden="true" className="size-8 md:size-10" />
      </button>
    </div>
  );
}
