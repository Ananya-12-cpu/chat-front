import { useState } from 'react';

type Props = {
  initialText: string;
  replacesLater: boolean; // true when sending would drop later messages
  onCancel: () => void;
  onSubmit: (text: string) => void;
};

const button =
  'h-9 rounded-lg px-4 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-35';

// Edits a sent message in place
export default function MessageEditor({ initialText, replacesLater, onCancel, onSubmit }: Props) {
  const [text, setText] = useState(initialText);
  const content = text.trim();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (content) onSubmit(content);
      }}
      className="min-w-0 flex-1 rounded-2xl border-2 border-line bg-card p-2 focus-within:border-accent"
    >
      <textarea
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        // Start with the cursor after the last character
        onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Escape') onCancel();
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
        }}
        maxLength={4000}
        aria-label="Edit message"
        className="field-sizing-content block max-h-60 w-full resize-none bg-transparent px-2 py-2 text-[15px] leading-7 outline-none"
      />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {replacesLater && (
          <p className="mr-auto pl-2 text-xs text-muted">Later messages will be replaced</p>
        )}
        <button type="button" onClick={onCancel} className={`${button} hover:bg-raised`}>
          Cancel
        </button>
        <button type="submit" disabled={!content} className={`${button} gradient-fill text-on-accent`}>
          Send
        </button>
      </div>
    </form>
  );
}
