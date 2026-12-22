'use client';

import { useState } from 'react';
import { Check, Share2 } from 'lucide-react';

interface ShareButtonProps {
  title: string;
  path?: string;
  className?: string;
}

export function ShareButton({ title, path, className = '' }: ShareButtonProps) {
  const [copied, setCopied] = useState(false);

  function getUrl(): string {
    if (typeof window === 'undefined') return '';
    return path ? `${window.location.origin}${path}` : window.location.href;
  }

  async function handleCopy() {
    const url = getUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback
    }
  }

  function handleWhatsApp() {
    const url = getUrl();
    const text = encodeURIComponent(`${title}\n${url}`);
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={() => void handleCopy()}
        title="Copy link"
        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-600" />
            <span className="text-emerald-700">Copied</span>
          </>
        ) : (
          <>
            <Share2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Share</span>
          </>
        )}
      </button>
      <button
        type="button"
        onClick={handleWhatsApp}
        title="Share on WhatsApp"
        className="inline-flex min-h-[36px] items-center rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
      >
        WA
      </button>
    </div>
  );
}
