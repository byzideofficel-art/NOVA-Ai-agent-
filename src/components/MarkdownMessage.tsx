import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownMessageProps {
  content: string;
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key++}
          className="px-1.5 py-0.5 rounded bg-slate-800/90 border border-slate-700/70 text-blue-300 font-mono text-[0.85em]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key++} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key++} className="italic text-slate-200">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch && isSafeHttpUrl(linkMatch[2])) {
        nodes.push(
          <a
            key={key++}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-400 underline underline-offset-2 hover:text-blue-300"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(token);
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

const CodeBlock: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-800 bg-[#050914]">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-800/90 bg-slate-900/70 text-xs text-slate-400">
        <span className="font-mono">{language || 'code'}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-slate-800 text-slate-300 transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs sm:text-[13px] leading-relaxed font-mono text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
};

export const MarkdownMessage: React.FC<MarkdownMessageProps> = ({ content }) => {
  const segments: { type: 'text' | 'code'; content: string; lang?: string }[] = [];
  const fenceRegex = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIdx) {
      segments.push({ type: 'text', content: content.slice(lastIdx, match.index) });
    }
    segments.push({ type: 'code', lang: match[1], content: match[2].replace(/\n$/, '') });
    lastIdx = fenceRegex.lastIndex;
  }

  if (lastIdx < content.length) {
    segments.push({ type: 'text', content: content.slice(lastIdx) });
  }

  return (
    <div className="space-y-2.5 text-[15px] leading-[1.65] text-slate-100 break-words">
      {segments.map((seg, sIdx) => {
        if (seg.type === 'code') {
          return <CodeBlock key={sIdx} language={seg.lang || 'code'} code={seg.content} />;
        }

        const lines = seg.content.split('\n');
        const blocks: React.ReactNode[] = [];
        let listItems: string[] = [];
        let orderedItems: string[] = [];

        const flushLists = (keyPrefix: string) => {
          if (listItems.length > 0) {
            blocks.push(
              <ul key={`${keyPrefix}-ul`} className="list-disc pl-5 space-y-1 text-slate-200">
                {listItems.map((item, i) => (
                  <li key={i}>{renderInline(item)}</li>
                ))}
              </ul>
            );
            listItems = [];
          }
          if (orderedItems.length > 0) {
            blocks.push(
              <ol key={`${keyPrefix}-ol`} className="list-decimal pl-5 space-y-1 text-slate-200">
                {orderedItems.map((item, i) => (
                  <li key={i}>{renderInline(item)}</li>
                ))}
              </ol>
            );
            orderedItems = [];
          }
        };

        lines.forEach((rawLine, lIdx) => {
          const line = rawLine.trimEnd();
          const trimmed = line.trim();

          if (!trimmed) {
            flushLists(`${sIdx}-${lIdx}`);
            return;
          }

          if (trimmed.startsWith('### ')) {
            flushLists(`${sIdx}-${lIdx}`);
            blocks.push(
              <h3 key={`${sIdx}-${lIdx}`} className="font-display text-base font-semibold text-white pt-1">
                {renderInline(trimmed.slice(4))}
              </h3>
            );
            return;
          }

          if (trimmed.startsWith('## ')) {
            flushLists(`${sIdx}-${lIdx}`);
            blocks.push(
              <h2 key={`${sIdx}-${lIdx}`} className="font-display text-lg font-semibold text-white pt-1.5">
                {renderInline(trimmed.slice(3))}
              </h2>
            );
            return;
          }

          if (trimmed.startsWith('# ')) {
            flushLists(`${sIdx}-${lIdx}`);
            blocks.push(
              <h1 key={`${sIdx}-${lIdx}`} className="font-display text-xl font-bold text-white pt-1.5">
                {renderInline(trimmed.slice(2))}
              </h1>
            );
            return;
          }

          if (trimmed.startsWith('> ')) {
            flushLists(`${sIdx}-${lIdx}`);
            blocks.push(
              <blockquote
                key={`${sIdx}-${lIdx}`}
                className="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-2.5 text-slate-300 italic"
              >
                {renderInline(trimmed.slice(2))}
              </blockquote>
            );
            return;
          }

          const ulMatch = trimmed.match(/^[-*]\s+(.+)$/);
          if (ulMatch) {
            if (orderedItems.length > 0) flushLists(`${sIdx}-${lIdx}`);
            listItems.push(ulMatch[1]);
            return;
          }

          const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
          if (olMatch) {
            if (listItems.length > 0) flushLists(`${sIdx}-${lIdx}`);
            orderedItems.push(olMatch[1]);
            return;
          }

          flushLists(`${sIdx}-${lIdx}`);
          blocks.push(
            <p key={`${sIdx}-${lIdx}`} className="text-slate-100">
              {renderInline(line)}
            </p>
          );
        });

        flushLists(`${sIdx}-end`);
        return <React.Fragment key={sIdx}>{blocks}</React.Fragment>;
      })}
    </div>
  );
};
