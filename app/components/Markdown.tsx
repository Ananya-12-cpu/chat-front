import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { fadeWords } from '../lib/fade-words';

// Renders model output. Raw HTML is not enabled, so replies can't inject markup.
export default function Markdown({ text, animate }: { text: string; animate?: boolean }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={animate ? [fadeWords] : []}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
          // Don't auto-load remote images chosen by the model
          img: ({ alt }) => <span>{alt}</span>,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
