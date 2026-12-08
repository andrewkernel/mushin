import React, { useMemo } from 'react';
import katex from 'katex';

export interface MathBlockProps {
  latex: string;
  display?: boolean;
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLSpanElement>) => void;
  title?: string;
}

export const MathBlock: React.FC<MathBlockProps> = ({
  latex,
  display = false,
  className = '',
  onClick,
  title,
}) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex || '\\;', {
        displayMode: display,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return latex;
    }
  }, [latex, display]);

  return (
    <span
      className={className}
      onClick={onClick}
      title={title}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};

export interface MarkdownMathRendererProps {
  content: string;
  useSerifHeadings: boolean;
  monoHeadings?: boolean;
}

export const MarkdownMathRenderer: React.FC<MarkdownMathRendererProps> = ({
  content,
  useSerifHeadings,
  monoHeadings = false,
}) => {
  const blocks = useMemo(() => {
    const out: string[] = [];
    const lines = content.replace(/\r\n/g, '\n').split('\n');
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // Fenced code block
      if (trimmed.startsWith('```')) {
        const buf = [line];
        i++;
        while (i < lines.length) {
          buf.push(lines[i]);
          if (lines[i].trim().startsWith('```')) {
            i++;
            break;
          }
          i++;
        }
        out.push(buf.join('\n'));
        continue;
      }

      // Multi-line $$ block math
      if (trimmed === '$$' || (trimmed.startsWith('$$') && !trimmed.slice(2).includes('$$'))) {
        const buf = [line];
        i++;
        while (i < lines.length) {
          buf.push(lines[i]);
          if (lines[i].trim().endsWith('$$')) {
            i++;
            break;
          }
          i++;
        }
        out.push(buf.join('\n'));
        continue;
      }

      // Accumulate contiguous non-empty lines for paragraphs/lists/quotes
      const buf: string[] = [];
      while (i < lines.length && lines[i].trim() !== '') {
        const cur = lines[i].trim();
        if (buf.length > 0 && (cur.startsWith('```') || cur.startsWith('$$') || cur.startsWith(':::artifact '))) {
          break;
        }
        buf.push(lines[i]);
        i++;
        if (cur.startsWith(':::artifact ') || cur === '---' || cur === '***') {
          break;
        }
      }
      if (buf.length > 0) out.push(buf.join('\n'));
    }

    return out;
  }, [content]);

  const renderInline = (text: string) => {
    const parts = text.split(/(\$[^$\n]+\$|\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[\[[^\]]+\]\])/g);
    return parts.map((part, idx) => {
      if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
        return <MathBlock key={idx} latex={part.slice(1, -1)} />;
      }
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={idx} className="font-semibold text-[var(--fg)]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return (
          <em key={idx} className="italic text-[var(--fg-2)]">
            {part.slice(1, -1)}
          </em>
        );
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return (
          <code
            key={idx}
            className="mono text-[12.5px] px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-soft)] text-[var(--fg)]"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith('[[') && part.endsWith(']]') && part.length > 4) {
        return (
          <span
            key={idx}
            className="px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--accent)] text-[13px] fw-510"
          >
            {part.slice(2, -2)}
          </span>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-4">
      {blocks.map((block, i) => {
        const trimmed = block.trim();
        if (!trimmed) return null;

        if (trimmed.startsWith(':::artifact ')) {
          const kind = trimmed.replace(':::artifact ', '').trim();
          return (
            <div
              key={i}
              className="px-3.5 py-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[12px] mono text-[var(--muted)]"
            >
              Interactive Artifact: {kind}
            </div>
          );
        }

        if (trimmed.startsWith('```')) {
          const lines = trimmed.split('\n');
          const lang = lines[0].replace(/^```/, '').trim();
          const code = lines.slice(1, lines[lines.length - 1].trim() === '```' ? -1 : undefined).join('\n');
          return (
            <div key={i} className="shell-outer">
              <div className="shell-inner overflow-x-auto">
                {lang && (
                  <div className="px-3.5 py-1.5 border-b border-[var(--border-soft)] text-[10.5px] mono text-[var(--meta)] uppercase">
                    {lang}
                  </div>
                )}
                <pre className="p-3.5 mono text-[12.5px] leading-[1.6] text-[var(--fg-2)] m-0">
                  <code>{code}</code>
                </pre>
              </div>
            </div>
          );
        }

        if (trimmed.startsWith('$$') && trimmed.endsWith('$$')) {
          const latex = trimmed.slice(2, -2).trim();
          return (
            <div key={i} className="shell-outer">
              <div className="shell-inner px-5 py-4 text-center overflow-x-auto">
                <MathBlock latex={latex} display />
              </div>
            </div>
          );
        }

        if (trimmed === '---' || trimmed === '***') {
          return <hr key={i} className="border-0 border-t border-[var(--border)] my-5" />;
        }

        if (trimmed.startsWith('# ')) {
          const headingCls = monoHeadings
            ? 'mono uppercase text-[24px] tracking-[-0.02em] font-normal'
            : useSerifHeadings
              ? 'serif-heading text-[32px] leading-[1.14] font-normal'
              : 'text-[28px] leading-[1.15] tracking-[-0.025em] font-semibold';
          return (
            <h1 key={i} className={`${headingCls} text-[var(--fg)] pt-1`}>
              {renderInline(trimmed.slice(2))}
            </h1>
          );
        }

        if (trimmed.startsWith('## ')) {
          return (
            <h2
              key={i}
              className="text-[17px] leading-snug tracking-[-0.015em] font-semibold text-[var(--fg)] pt-3"
            >
              {renderInline(trimmed.slice(3))}
            </h2>
          );
        }

        if (trimmed.startsWith('### ')) {
          return (
            <h3
              key={i}
              className="text-[15px] leading-snug tracking-[-0.01em] fw-510 text-[var(--fg)] pt-2"
            >
              {renderInline(trimmed.slice(4))}
            </h3>
          );
        }

        if (trimmed.startsWith('> ')) {
          const quoteText = trimmed
            .split('\n')
            .map((l) => l.replace(/^>\s?/, ''))
            .join(' ');
          return (
            <blockquote
              key={i}
              className="pl-4 border-l-2 border-[var(--accent)] text-[14px] leading-[1.68] text-[var(--muted)] italic"
            >
              {renderInline(quoteText)}
            </blockquote>
          );
        }

        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          const lines = trimmed.split('\n');
          return (
            <ul key={i} className="space-y-2 pl-5 list-disc text-[14.5px] leading-[1.68] text-[var(--fg-2)]">
              {lines.map((line, j) => (
                <li key={j}>{renderInline(line.replace(/^[-*]\s+/, ''))}</li>
              ))}
            </ul>
          );
        }

        if (/^\d+\.\s+/.test(trimmed)) {
          const lines = trimmed.split('\n');
          return (
            <ol key={i} className="space-y-2 pl-5 list-decimal text-[14.5px] leading-[1.68] text-[var(--fg-2)]">
              {lines.map((line, j) => (
                <li key={j}>{renderInline(line.replace(/^\d+\.\s+/, ''))}</li>
              ))}
            </ol>
          );
        }

        return (
          <p key={i} className="text-[14.5px] leading-[1.72] text-[var(--fg-2)]">
            {renderInline(trimmed)}
          </p>
        );
      })}
    </div>
  );
};
