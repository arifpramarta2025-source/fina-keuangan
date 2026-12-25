import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { useModalKeys } from '../hooks/useModalKeys';

export interface DialogRequest {
  kind: 'confirm' | 'notice';
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  typedWord?: string;
}

interface AppDialogProps {
  request: DialogRequest;
  onAnswer: (confirmed: boolean) => void;
}

/** One question or message on top of everything else. Esc and the backdrop mean "no". */
export const AppDialog: React.FC<AppDialogProps> = ({ request, onAnswer }) => {
  const [typed, setTyped] = useState('');
  const confirmRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const isNotice = request.kind === 'notice';
  const canConfirm = !request.typedWord || typed.trim() === request.typedWord;

  useModalKeys(true, {
    onClose: () => onAnswer(isNotice),
    onEnter: () => canConfirm && !request.danger && onAnswer(true),
  });

  // A stray Enter must never confirm something that cannot be undone.
  useEffect(() => {
    const first = request.typedWord ? inputRef : request.danger ? cancelRef : confirmRef;
    first.current?.focus();
  }, [request.typedWord, request.danger]);

  const Icon = isNotice ? Info : AlertTriangle;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={(event) => event.target === event.currentTarget && onAnswer(isNotice)}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="app-dialog-title"
        aria-describedby="app-dialog-message"
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-sm p-5 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-9 h-9 shrink-0 rounded-xl flex items-center justify-center ${
              request.danger ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-600'
            }`}
          >
            <Icon className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <h3 id="app-dialog-title" className="text-sm font-semibold text-slate-900">
              {request.title}
            </h3>
            <p
              id="app-dialog-message"
              className="text-sm text-slate-600 whitespace-pre-line break-words"
            >
              {request.message}
            </p>
          </div>
        </div>

        {request.typedWord && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (canConfirm) onAnswer(true);
            }}
          >
            <label htmlFor="app-dialog-word" className="text-xs text-slate-600 block mb-1">
              Ketik <span className="font-bold text-slate-900">{request.typedWord}</span> untuk
              melanjutkan
            </label>
            <input
              id="app-dialog-word"
              ref={inputRef}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
            />
          </form>
        )}

        <div className="flex justify-end gap-2">
          {!isNotice && (
            <button
              ref={cancelRef}
              type="button"
              onClick={() => onAnswer(false)}
              className="px-4 py-2.5 text-sm font-semibold rounded-xl text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Batal
            </button>
          )}
          <button
            ref={confirmRef}
            type="button"
            disabled={!canConfirm}
            onClick={() => onAnswer(true)}
            className={`px-4 py-2.5 text-sm font-semibold rounded-xl text-white disabled:opacity-40 disabled:cursor-not-allowed ${
              request.danger
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {request.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
