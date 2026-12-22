'use client';

import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';

interface ExamInfoPopoverProps {
  title: string;
  mode: string;
  durationSeconds: number;
  totalQuestions: number;
  maxMarks: string | number;
  passingMarks?: string | number | null;
  positiveMarks?: number;
  negativeMarks?: number;
}

export function ExamInfoPopover({
  title,
  mode,
  durationSeconds,
  totalQuestions,
  maxMarks,
  passingMarks,
  positiveMarks = 2,
  negativeMarks = 0.5,
}: ExamInfoPopoverProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);

  function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      const left = Math.min(rect.left, window.innerWidth - 272);
      setPos({ top: rect.bottom + 6, left: Math.max(12, left) });
    }
    setOpen((v) => !v);
  }

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={toggle}
        title="Exam Details"
        aria-label={`Exam details for ${title}`}
        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-400 hover:bg-indigo-50 hover:text-[#4F46E5]"
      >
        <Info className="h-4 w-4" />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[9998]"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ top: pos.top, left: pos.left }}
              className="fixed z-[9999] w-64 rounded-xl border border-slate-200 bg-white p-3.5 text-left text-xs shadow-xl"
            >
              <div className="font-bold text-slate-900">{title}</div>
              <div className="mt-0.5 text-[11px] font-medium uppercase text-[#4F46E5]">
                {mode}
              </div>
              <div className="mt-2.5 space-y-1.5 border-t border-slate-100 pt-2 text-slate-600">
                <div className="flex justify-between">
                  <span>Duration</span>
                  <span className="font-semibold text-slate-900">
                    {Math.round(durationSeconds / 60)} mins
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Questions</span>
                  <span className="font-semibold text-slate-900">
                    {totalQuestions}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Total Marks</span>
                  <span className="font-semibold text-slate-900">{maxMarks}</span>
                </div>
                <div className="flex justify-between">
                  <span>Positive Marking</span>
                  <span className="font-semibold text-emerald-600">
                    +{positiveMarks}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Negative Marking</span>
                  <span className="font-semibold text-rose-600">
                    -{negativeMarks}
                  </span>
                </div>
                {passingMarks !== undefined && passingMarks !== null && (
                  <div className="flex justify-between">
                    <span>Passing Marks</span>
                    <span className="font-semibold text-slate-900">
                      {passingMarks}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </>,
          document.body,
        )}
    </>
  );
}
