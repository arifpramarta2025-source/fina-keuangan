import React from 'react';
import { Loader2 } from 'lucide-react';

/** Full-screen wait, shown before there is anything true to draw. */
export const LoadingScreen: React.FC<{ message: string }> = ({ message }) => (
  <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center space-y-3 text-white font-sans">
    <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
    <p className="text-xs text-slate-400">{message}</p>
  </div>
);

/** Signed in, but the shared ledger cannot be opened: says why and offers to sign out. */
export const LedgerBlockedScreen: React.FC<{ message: string; onSignOut: () => void }> = ({
  message,
  onSignOut,
}) => (
  <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center gap-4 p-6 text-center text-white font-sans">
    <p className="max-w-sm text-sm text-slate-200">{message}</p>
    <button
      type="button"
      onClick={onSignOut}
      className="px-4 py-2 text-xs font-semibold rounded-xl bg-white text-slate-900"
    >
      Keluar
    </button>
  </div>
);

/** A notice above the page content. */
export const Banner: React.FC<{ tone: 'warning' | 'error'; children: React.ReactNode }> = ({
  tone,
  children,
}) => (
  <div
    role="alert"
    className={`mb-6 p-4 rounded-xl border text-xs ${
      tone === 'warning'
        ? 'bg-amber-50 border-amber-200 text-amber-800'
        : 'bg-rose-50 border-rose-200 text-rose-700'
    }`}
  >
    {children}
  </div>
);

/** Shown while a tab's code is still being fetched. */
export const TabFallback: React.FC = () => (
  <div className="flex justify-center py-16" role="status" aria-label="Memuat halaman">
    <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
  </div>
);

export const AppFooter: React.FC = () => (
  <footer className="border-t border-slate-200 bg-white py-6 mt-12 mb-20 lg:mb-0 text-xs text-slate-500">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
      <div className="flex flex-wrap items-center justify-center gap-x-2 text-center">
        <span className="font-semibold text-slate-800">FINA</span>
        <span>·</span>
        <span>Terinspirasi dari WPU FinAgent karya Sandhika Galih</span>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-slate-400">
        <span>Powered by Google Gemini & Firebase Firestore</span>
        <span>·</span>
        <span>Tersinkronisasi per akun Google</span>
      </div>
    </div>
  </footer>
);
