'use client';

import React from 'react';
import { AlertTriangle, Info, Lightbulb, Sparkles } from 'lucide-react';

export interface TocHeading {
  id: string;
  text: string;
}

type NoteBlock =
  | { type: 'h2'; id: string; text: string }
  | { type: 'bullet'; text: string }
  | { type: 'p'; text: string }
  | { type: 'image'; alt: string; url: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'callout'; variant: 'banner' | 'info' | 'tip' | 'warning'; title: string; lines: string[] };

export function parseRichNote(raw: string): { toc: TocHeading[]; blocks: NoteBlock[] } {
  const lines = raw.split(/\r?\n/);
  const toc: TocHeading[] = [];
  const blocks: NoteBlock[] = [];
  let hIdx = 0;
  let i = 0;

  while (i < lines.length) {
    const trimmed = (lines[i] ?? '').trim();
    if (!trimmed) {
      i++;
      continue;
    }

    // Callout / Gradient Block: :::banner / :::info / :::tip / :::warning ... :::
    const calloutMatch = trimmed.match(/^:::(banner|info|tip|warning)(?:\s+(.*))?$/i);
    if (calloutMatch) {
      const variant = calloutMatch[1]!.toLowerCase() as 'banner' | 'info' | 'tip' | 'warning';
      const title = (calloutMatch[2] ?? '').trim();
      const bodyLines: string[] = [];
      i++;
      while (i < lines.length && (lines[i] ?? '').trim() !== ':::') {
        const inner = (lines[i] ?? '').trim();
        if (inner) bodyLines.push(inner);
        i++;
      }
      if (i < lines.length && (lines[i] ?? '').trim() === ':::') i++;
      blocks.push({ type: 'callout', variant, title, lines: bodyLines });
      continue;
    }

    // Markdown Table: | A | B |
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length) {
        const rowLine = (lines[i] ?? '').trim();
        if (rowLine.startsWith('|') && rowLine.endsWith('|')) {
          tableLines.push(rowLine);
          i++;
        } else {
          break;
        }
      }
      if (tableLines.length >= 2) {
        const parseCells = (l: string) =>
          l
            .slice(1, -1)
            .split('|')
            .map((c) => c.trim());
        const headers = parseCells(tableLines[0]!);
        const startRow = /^[\s|:-]+$/.test(tableLines[1]!) ? 2 : 1;
        const rows = tableLines.slice(startRow).map(parseCells);
        blocks.push({ type: 'table', headers, rows });
        continue;
      }
      // Single pipe line falls through as paragraph
      blocks.push({ type: 'p', text: trimmed });
      continue;
    }

    // Image: ![caption](https://...)
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/i);
    if (imgMatch) {
      blocks.push({ type: 'image', alt: imgMatch[1] ?? '', url: imgMatch[2]! });
      i++;
      continue;
    }

    // Heading: # or ##
    if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
      const text = trimmed.replace(/^#+\s*/, '');
      const id = `sec-${++hIdx}`;
      toc.push({ id, text });
      blocks.push({ type: 'h2', id, text });
      i++;
      continue;
    }

    // Bullet
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      blocks.push({ type: 'bullet', text: trimmed.slice(2) });
      i++;
      continue;
    }

    blocks.push({ type: 'p', text: trimmed });
    i++;
  }

  return { toc, blocks };
}

function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-inherit">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function RichNoteRenderer({ content }: { content: string }) {
  const { blocks } = parseRichNote(content);

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-700 sm:text-base">
      {blocks.map((b, i) => {
        if (b.type === 'h2') {
          return (
            <h2
              key={i}
              id={b.id}
              className="border-b border-slate-100 pb-1.5 pt-4 text-lg font-extrabold text-slate-900 sm:text-xl"
            >
              {b.text}
            </h2>
          );
        }

        if (b.type === 'bullet') {
          return (
            <div key={i} className="flex items-start gap-2.5 pl-2">
              <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#4F46E5]" />
              <span>{renderInlineBold(b.text)}</span>
            </div>
          );
        }

        if (b.type === 'image') {
          return (
            <figure key={i} className="my-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
              <img
                src={b.url}
                alt={b.alt || 'Study material visual'}
                className="mx-auto max-h-[420px] w-full object-contain"
              />
              {b.alt && (
                <figcaption className="border-t border-slate-200 bg-white px-4 py-2 text-center text-xs text-slate-500">
                  {b.alt}
                </figcaption>
              )}
            </figure>
          );
        }

        if (b.type === 'table') {
          return (
            <div key={i} className="my-4 overflow-x-auto rounded-2xl border border-slate-200 shadow-xs">
              <table className="w-full min-w-[420px] border-collapse text-left text-xs sm:text-sm">
                <thead className="bg-gradient-to-r from-[#0F172A] to-[#312E81] text-white">
                  <tr>
                    {b.headers.map((h, hi) => (
                      <th key={hi} className="px-4 py-2.5 font-bold">
                        {renderInlineBold(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {b.rows.map((row, ri) => (
                    <tr key={ri} className={ri % 2 === 1 ? 'bg-slate-50/70' : ''}>
                      {row.map((cell, ci) => (
                        <td key={ci} className="px-4 py-2.5 text-slate-700">
                          {renderInlineBold(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (b.type === 'callout') {
          if (b.variant === 'banner') {
            return (
              <div
                key={i}
                className="my-4 rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#312E81] p-5 text-white shadow-sm"
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
                  <Sparkles className="h-4 w-4" />
                  <span>{b.title || 'Highlight Summary'}</span>
                </div>
                <div className="mt-2 space-y-1 text-sm text-slate-100">
                  {b.lines.map((l, li) => (
                    <div key={li}>{renderInlineBold(l)}</div>
                  ))}
                </div>
              </div>
            );
          }

          const styles =
            b.variant === 'tip'
              ? {
                  box: 'border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-950',
                  heading: 'text-emerald-800',
                  Icon: Lightbulb,
                  defaultTitle: 'Exam Tip',
                }
              : b.variant === 'warning'
                ? {
                    box: 'border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 text-amber-950',
                    heading: 'text-amber-800',
                    Icon: AlertTriangle,
                    defaultTitle: 'Avoid Exam Confusion',
                  }
                : {
                    box: 'border-indigo-200 bg-gradient-to-r from-indigo-50 to-sky-50 text-indigo-950',
                    heading: 'text-[#4F46E5]',
                    Icon: Info,
                    defaultTitle: 'At a Glance',
                  };
          const CalloutIcon = styles.Icon;

          return (
            <div key={i} className={`my-4 rounded-2xl border p-4 sm:p-5 ${styles.box}`}>
              <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${styles.heading}`}>
                <CalloutIcon className="h-4 w-4" />
                <span>{b.title || styles.defaultTitle}</span>
              </div>
              <div className="mt-2 space-y-1 text-xs sm:text-sm">
                {b.lines.map((l, li) => (
                  <div key={li}>
                    {l.startsWith('- ') ? `• ${l.slice(2)}` : renderInlineBold(l)}
                  </div>
                ))}
              </div>
            </div>
          );
        }

        return <p key={i}>{renderInlineBold(b.text)}</p>;
      })}
    </div>
  );
}
