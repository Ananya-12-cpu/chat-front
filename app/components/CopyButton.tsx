import { useEffect, useState } from 'react';

type Status = 'idle' | 'copied' | 'failed';

const labels: Record<Status, string> = {
  idle: 'Copy',
  copied: 'Copied',
  failed: 'Copy failed',
};

// Copies a reply as written by the model (Markdown source)
export default function CopyButton({ text }: { text: string }) {
  const [status, setStatus] = useState<Status>('idle');

  // Go back to "Copy" after a moment
  useEffect(() => {
    if (status === 'idle') return;
    const timer = setTimeout(() => setStatus('idle'), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  const copy = async () => {
    try {
      // Throws when the browser blocks access or the page isn't on HTTPS/localhost
      await navigator.clipboard.writeText(text);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      className="-ml-2 mt-1 flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs text-muted outline-none transition-colors hover:bg-raised hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
    >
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
        <path d={status === 'copied' ? 'M5 12.5l4.5 4.5L19 7.5' : 'M9 9h11v11H9zM15 9V4H4v11h5'} />
      </svg>
      <span aria-live="polite">{labels[status]}</span>
    </button>
  );
}
