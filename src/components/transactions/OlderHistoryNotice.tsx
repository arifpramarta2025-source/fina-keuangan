import React from 'react';
import { History } from 'lucide-react';
import { formatMonthYear } from '../../utils/transactionWindow';

export interface HistoryLoader {
  unloadedCount: number | null;
  loadedFrom: string;
  isAllLoaded: boolean;
  isLoading: boolean;
  error: string | null;
  loadPrevious: () => Promise<void>;
  loadAll: () => Promise<void>;
}

/**
 * Says how far back the list reaches and offers to load more. The app reads only recent
 * months at start, so older history comes on request.
 */
export const OlderHistoryNotice: React.FC<{ history: HistoryLoader }> = ({ history }) => (
  <>
    {!history.isAllLoaded && history.unloadedCount !== 0 && (
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
        <p className="flex items-start gap-2">
          <History className="w-4 h-4 shrink-0 text-slate-400" />
          <span>
            Daftar, filter, dan pencarian mencakup data sejak {formatMonthYear(history.loadedFrom)}.{' '}
            {history.unloadedCount === null
              ? 'Jumlah riwayat lama belum diketahui.'
              : `${history.unloadedCount} transaksi lebih lama belum dimuat.`}
          </span>
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={history.loadPrevious}
            disabled={history.isLoading}
            className="px-3 py-2 font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-xl transition-colors"
          >
            {history.isLoading ? 'Memuat...' : 'Muat 3 Bulan Sebelumnya'}
          </button>
          <button
            type="button"
            onClick={history.loadAll}
            disabled={history.isLoading}
            className="px-3 py-2 font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-xl transition-colors"
          >
            Muat Semua
          </button>
        </div>
      </div>
    )}

    {history.error && (
      <p
        role="alert"
        className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700"
      >
        {history.error}
      </p>
    )}
  </>
);
