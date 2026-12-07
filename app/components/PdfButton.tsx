import type { MouseEvent } from 'react';

// Always black on white, whatever the app's theme
const styles = `
  @page { margin: 18mm; }
  body { margin: 0; color: #111; font: 11pt/1.6 system-ui, sans-serif; overflow-wrap: break-word; }
  header { margin-bottom: 16pt; border-bottom: 1px solid #ccc; padding-bottom: 8pt; white-space: pre-wrap; font-weight: 600; }
  h1, h2, h3, h4 { line-height: 1.3; break-after: avoid; }
  pre { white-space: pre-wrap; background: #f4f4f4; padding: 8pt; border-radius: 4pt; print-color-adjust: exact; }
  code { font-family: ui-monospace, Consolas, monospace; font-size: 9.5pt; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #bbb; padding: 4pt 6pt; text-align: left; }
  tr { break-inside: avoid; }
  blockquote { margin-left: 0; border-left: 3px solid #ccc; padding-left: 10pt; color: #444; }
  a { color: #1a4fb4; }
`;

// Prints one exchange from a hidden frame, so the rest of the app stays out of the PDF
function printReply(question: string, reply: Element) {
  document.getElementById('pdf-frame')?.remove(); // left over from the last print

  const frame = document.createElement('iframe');
  frame.id = 'pdf-frame';
  frame.inert = true;
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
  document.body.append(frame);

  const view = frame.contentWindow!;
  const doc = frame.contentDocument!;
  doc.head.innerHTML = `<style>${styles}</style>`;

  const header = doc.createElement('header');
  header.textContent = question; // textContent: user input is never parsed as HTML
  header.hidden = !question;
  doc.body.append(header, doc.importNode(reply, true));

  // Browsers suggest the title as the file name
  const appTitle = document.title;
  document.title = doc.title = question.slice(0, 60) || 'AI response';
  view.onafterprint = () => (document.title = appTitle);

  view.focus();
  view.print();
}

export default function PdfButton({ question }: { question: string }) {
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    const reply = e.currentTarget.closest('[data-reply]')?.querySelector('.markdown');
    if (reply) printReply(question, reply);
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-1 flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs text-muted outline-none transition-colors hover:bg-raised hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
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
        <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14" />
      </svg>
      Save as PDF
    </button>
  );
}
