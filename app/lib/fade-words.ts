import type { Element, ElementContent, Root } from 'hast';

// Rehype plugin: wraps each word in a span so that new words can fade in.
// React keeps the spans already on screen, so only new ones animate.
export function fadeWords() {
  const wrap = (node: Root | Element) => {
    node.children = (node.children as ElementContent[]).flatMap((child): ElementContent[] => {
      if (child.type === 'element') {
        // Code blocks keep their text as it is
        if (child.tagName !== 'pre') wrap(child);
        return [child];
      }
      if (child.type !== 'text') return [child];

      // Whitespace stays as plain text, which tables and lists require
      return child.value
        .split(/(\s+)/)
        .filter(Boolean)
        .map((value) =>
          value.trim()
            ? {
                type: 'element',
                tagName: 'span',
                properties: { className: ['fade-word'] },
                children: [{ type: 'text', value }],
              }
            : { type: 'text', value },
        );
    });
  };
  return wrap;
}
