'use client';

import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Image as ImageIcon,
  List,
  Plus,
  Sparkles,
  Table2,
  Trash2,
  Type,
  Heading2,
} from 'lucide-react';
import { parseRichNote } from '@/components/RichNoteRenderer';

export type VisualBlock =
  | { id: string; type: 'heading'; text: string }
  | { id: string; type: 'paragraph'; text: string }
  | { id: string; type: 'bullets'; items: string[] }
  | { id: string; type: 'table'; headers: string[]; rows: string[][] }
  | { id: string; type: 'image'; url: string; caption: string }
  | {
      id: string;
      type: 'callout';
      variant: 'banner' | 'info' | 'tip' | 'warning';
      title: string;
      body: string;
    };

let nextUid = 1;
function uid() {
  return `blk_${Date.now()}_${nextUid++}`;
}

export function blocksToMarkdown(blocks: VisualBlock[]): string {
  return blocks
    .map((b) => {
      if (b.type === 'heading') return b.text.trim() ? `## ${b.text.trim()}` : '';
      if (b.type === 'paragraph') return b.text.trim();
      if (b.type === 'bullets') {
        return b.items
          .map((it) => it.trim())
          .filter(Boolean)
          .map((it) => `- ${it}`)
          .join('\n');
      }
      if (b.type === 'table') {
        const cleanHeaders = b.headers.map((h) => h.trim() || 'Column');
        const headLine = `| ${cleanHeaders.join(' | ')} |`;
        const sepLine = `| ${cleanHeaders.map(() => '---').join(' | ')} |`;
        const rowLines = b.rows.map(
          (r) => `| ${cleanHeaders.map((_, idx) => (r[idx] ?? '').trim()).join(' | ')} |`,
        );
        return [headLine, sepLine, ...rowLines].join('\n');
      }
      if (b.type === 'image') {
        return b.url.trim() ? `![${b.caption.trim()}](${b.url.trim()})` : '';
      }
      if (b.type === 'callout') {
        const body = b.body.trim();
        return `:::${b.variant} ${b.title.trim()}\n${body}\n:::`;
      }
      return '';
    })
    .filter(Boolean)
    .join('\n\n');
}

export function markdownToBlocks(raw: string): VisualBlock[] {
  if (!raw.trim()) return [];
  const { blocks } = parseRichNote(raw);
  const out: VisualBlock[] = [];

  for (const b of blocks) {
    if (b.type === 'h2') {
      out.push({ id: uid(), type: 'heading', text: b.text });
    } else if (b.type === 'p') {
      out.push({ id: uid(), type: 'paragraph', text: b.text });
    } else if (b.type === 'bullet') {
      const prev = out[out.length - 1];
      if (prev && prev.type === 'bullets') {
        prev.items.push(b.text);
      } else {
        out.push({ id: uid(), type: 'bullets', items: [b.text] });
      }
    } else if (b.type === 'table') {
      out.push({ id: uid(), type: 'table', headers: b.headers, rows: b.rows });
    } else if (b.type === 'image') {
      out.push({ id: uid(), type: 'image', url: b.url, caption: b.alt });
    } else if (b.type === 'callout') {
      out.push({
        id: uid(),
        type: 'callout',
        variant: b.variant,
        title: b.title,
        body: b.lines.join('\n'),
      });
    }
  }
  return out;
}

interface VisualNoteBuilderProps {
  value: string;
  onChange: (markdown: string) => void;
  resetKey: string;
}

export function VisualNoteBuilder({
  value,
  onChange,
  resetKey,
}: VisualNoteBuilderProps) {
  const [blocks, setBlocks] = useState<VisualBlock[]>(() => markdownToBlocks(value));

  useEffect(() => {
    setBlocks(markdownToBlocks(value));
    // Only re-parse when switching which material is being edited
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  function commit(next: VisualBlock[]) {
    setBlocks(next);
    onChange(blocksToMarkdown(next));
  }

  function addBlock(type: VisualBlock['type']) {
    let created: VisualBlock;
    if (type === 'heading') {
      created = { id: uid(), type: 'heading', text: '' };
    } else if (type === 'paragraph') {
      created = { id: uid(), type: 'paragraph', text: '' };
    } else if (type === 'bullets') {
      created = { id: uid(), type: 'bullets', items: [''] };
    } else if (type === 'table') {
      created = {
        id: uid(),
        type: 'table',
        headers: ['Topic', 'Key Fact'],
        rows: [
          ['', ''],
          ['', ''],
        ],
      };
    } else if (type === 'image') {
      created = { id: uid(), type: 'image', url: '', caption: '' };
    } else {
      created = {
        id: uid(),
        type: 'callout',
        variant: 'info',
        title: 'At a Glance',
        body: '',
      };
    }
    commit([...blocks, created]);
  }

  function updateBlock(id: string, updater: (b: VisualBlock) => VisualBlock) {
    commit(blocks.map((b) => (b.id === id ? updater(b) : b)));
  }

  function moveBlock(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    const tmp = next[idx]!;
    next[idx] = next[target]!;
    next[target] = tmp;
    commit(next);
  }

  function removeBlock(id: string) {
    commit(blocks.filter((b) => b.id !== id));
  }

  return (
    <div className="space-y-3">
      {/* Friendly Add-Block Toolbar */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2">
        <button
          type="button"
          onClick={() => addBlock('heading')}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-[#4F46E5]"
        >
          <Heading2 className="h-3.5 w-3.5" />
          <span>Heading</span>
        </button>
        <button
          type="button"
          onClick={() => addBlock('paragraph')}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-[#4F46E5]"
        >
          <Type className="h-3.5 w-3.5" />
          <span>Text</span>
        </button>
        <button
          type="button"
          onClick={() => addBlock('bullets')}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-[#4F46E5]"
        >
          <List className="h-3.5 w-3.5" />
          <span>Bullets</span>
        </button>
        <button
          type="button"
          onClick={() => addBlock('table')}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-[#4F46E5]"
        >
          <Table2 className="h-3.5 w-3.5" />
          <span>Table</span>
        </button>
        <button
          type="button"
          onClick={() => addBlock('image')}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-[#4F46E5]"
        >
          <ImageIcon className="h-3.5 w-3.5" />
          <span>Image</span>
        </button>
        <button
          type="button"
          onClick={() => addBlock('callout')}
          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-[#4F46E5] hover:bg-indigo-100"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Highlight Box</span>
        </button>
      </div>

      {/* Block List */}
      {blocks.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
          Click any button above (<strong>Heading</strong>, <strong>Text</strong>,{' '}
          <strong>Bullets</strong>, <strong>Table</strong>, <strong>Image</strong>, or{' '}
          <strong>Highlight Box</strong>) to start building your note — no coding or markdown needed.
        </div>
      ) : (
        <div className="space-y-3">
          {blocks.map((b, idx) => (
            <div
              key={b.id}
              className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2"
            >
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-slate-400">
                <span>
                  {b.type === 'callout' ? `Highlight Box (${b.variant})` : b.type}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveBlock(idx, -1)}
                    className="rounded p-1 hover:bg-slate-100 disabled:opacity-30"
                    title="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5 text-slate-600" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === blocks.length - 1}
                    onClick={() => moveBlock(idx, 1)}
                    className="rounded p-1 hover:bg-slate-100 disabled:opacity-30"
                    title="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5 text-slate-600" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBlock(b.id)}
                    className="rounded p-1 text-rose-500 hover:bg-rose-50"
                    title="Remove block"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {b.type === 'heading' && (
                <input
                  type="text"
                  value={b.text}
                  onChange={(e) =>
                    updateBlock(b.id, (cur) => ({ ...cur, text: e.target.value }) as VisualBlock)
                  }
                  placeholder="Section heading (e.g. Administrative Divisions)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold text-slate-900"
                />
              )}

              {b.type === 'paragraph' && (
                <textarea
                  rows={3}
                  value={b.text}
                  onChange={(e) =>
                    updateBlock(b.id, (cur) => ({ ...cur, text: e.target.value }) as VisualBlock)
                  }
                  placeholder="Write paragraph text here..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              )}

              {b.type === 'bullets' && (
                <textarea
                  rows={Math.max(3, b.items.length)}
                  value={b.items.join('\n')}
                  onChange={(e) =>
                    updateBlock(b.id, (cur) =>
                      cur.type === 'bullets'
                        ? { ...cur, items: e.target.value.split('\n') }
                        : cur,
                    )
                  }
                  placeholder="One bullet point per line..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              )}

              {b.type === 'image' && (
                <div className="space-y-2">
                  <input
                    type="url"
                    value={b.url}
                    onChange={(e) =>
                      updateBlock(b.id, (cur) =>
                        cur.type === 'image' ? { ...cur, url: e.target.value } : cur,
                      )
                    }
                    placeholder="Paste image URL (https://...)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    value={b.caption}
                    onChange={(e) =>
                      updateBlock(b.id, (cur) =>
                        cur.type === 'image' ? { ...cur, caption: e.target.value } : cur,
                      )
                    }
                    placeholder="Caption (optional)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  {b.url.startsWith('http') && (
                    <img
                      src={b.url}
                      alt={b.caption || 'Preview'}
                      className="max-h-36 rounded-lg border border-slate-200 object-contain"
                    />
                  )}
                </div>
              )}

              {b.type === 'callout' && (
                <div className="space-y-2">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <select
                      value={b.variant}
                      onChange={(e) =>
                        updateBlock(b.id, (cur) =>
                          cur.type === 'callout'
                            ? {
                                ...cur,
                                variant: e.target.value as 'banner' | 'info' | 'tip' | 'warning',
                              }
                            : cur,
                        )
                      }
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                    >
                      <option value="banner">Dark Gradient Banner</option>
                      <option value="info">Blue Info / At a Glance</option>
                      <option value="tip">Green Exam Tip</option>
                      <option value="warning">Amber Warning / Trap</option>
                    </select>
                    <input
                      type="text"
                      value={b.title}
                      onChange={(e) =>
                        updateBlock(b.id, (cur) =>
                          cur.type === 'callout' ? { ...cur, title: e.target.value } : cur,
                        )
                      }
                      placeholder="Box title"
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={b.body}
                    onChange={(e) =>
                      updateBlock(b.id, (cur) =>
                        cur.type === 'callout' ? { ...cur, body: e.target.value } : cur,
                      )
                    }
                    placeholder="Highlight text or key facts..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}

              {b.type === 'table' && (
                <div className="space-y-2">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr>
                          {b.headers.map((h, ci) => (
                            <th key={ci} className="p-1">
                              <input
                                type="text"
                                value={h}
                                onChange={(e) =>
                                  updateBlock(b.id, (cur) => {
                                    if (cur.type !== 'table') return cur;
                                    const headers = [...cur.headers];
                                    headers[ci] = e.target.value;
                                    return { ...cur, headers };
                                  })
                                }
                                placeholder={`Header ${ci + 1}`}
                                className="w-full min-w-[90px] rounded border border-indigo-200 bg-indigo-50 px-2 py-1 font-bold text-slate-900"
                              />
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {b.rows.map((row, ri) => (
                          <tr key={ri}>
                            {b.headers.map((_, ci) => (
                              <td key={ci} className="p-1">
                                <input
                                  type="text"
                                  value={row[ci] ?? ''}
                                  onChange={(e) =>
                                    updateBlock(b.id, (cur) => {
                                      if (cur.type !== 'table') return cur;
                                      const rows = cur.rows.map((r) => [...r]);
                                      rows[ri]![ci] = e.target.value;
                                      return { ...cur, rows };
                                    })
                                  }
                                  placeholder="Cell"
                                  className="w-full min-w-[90px] rounded border border-slate-200 px-2 py-1"
                                />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock(b.id, (cur) =>
                          cur.type === 'table'
                            ? { ...cur, rows: [...cur.rows, cur.headers.map(() => '')] }
                            : cur,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add Row</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock(b.id, (cur) =>
                          cur.type === 'table'
                            ? {
                                ...cur,
                                headers: [...cur.headers, `Col ${cur.headers.length + 1}`],
                                rows: cur.rows.map((r) => [...r, '']),
                              }
                            : cur,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add Column</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
