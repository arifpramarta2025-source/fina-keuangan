import React from 'react';
import { Search } from 'lucide-react';
import { MEMBERS } from '../../utils/members';
import { SortOrder, TransactionFilters } from '../../utils/transactionFilter';

interface TransactionFilterBarProps {
  filters: TransactionFilters;
  /** Receives only the filter that changed. */
  onChange: (patch: Partial<TransactionFilters>) => void;
  /** Every category the owner can pick, including ones only old transactions use. */
  categoryNames: string[];
}

/** Search box and drop downs that narrow and order the Riwayat list. */
export const TransactionFilterBar: React.FC<TransactionFilterBarProps> = ({
  filters,
  onChange,
  categoryNames,
}) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-2">
    {/* Search Box */}
    <div className="lg:col-span-2 relative">
      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
      <input
        type="text"
        value={filters.search}
        onChange={(e) => onChange({ search: e.target.value })}
        placeholder="Cari merchant, kategori, atau catatan..."
        className="w-full pl-10 pr-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
      />
    </div>

    {/* Type Filter */}
    <div>
      <select
        value={filters.type}
        onChange={(e) => onChange({ type: e.target.value as TransactionFilters['type'] })}
        className="w-full px-3 py-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
      >
        <option value="all">Semua Tipe (Semua)</option>
        <option value="expense">Pengeluaran Saja</option>
        <option value="income">Pemasukan Saja</option>
      </select>
    </div>

    {/* Category Filter */}
    <div>
      <select
        value={filters.category}
        onChange={(e) => onChange({ category: e.target.value })}
        className="w-full px-3 py-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
      >
        <option value="all">Semua Kategori</option>
        {categoryNames.map((cat) => (
          <option key={cat} value={cat}>
            {cat}
          </option>
        ))}
      </select>
    </div>

    {/* Recorder Filter */}
    <div>
      <select
        value={filters.recorder}
        onChange={(e) => onChange({ recorder: e.target.value })}
        aria-label="Filter pencatat"
        className="w-full px-3 py-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
      >
        <option value="all">Semua Pencatat</option>
        {MEMBERS.map((member) => (
          <option key={member.name} value={member.name}>
            Dicatat {member.name}
          </option>
        ))}
      </select>
    </div>

    {/* Sort By */}
    <div>
      <select
        value={filters.sortBy}
        onChange={(e) => onChange({ sortBy: e.target.value as SortOrder })}
        className="w-full px-3 py-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
      >
        <option value="date-desc">Tanggal Terbaru</option>
        <option value="date-asc">Tanggal Terlama</option>
        <option value="amount-desc">Nominal Tertinggi</option>
        <option value="amount-asc">Nominal Terendah</option>
      </select>
    </div>
  </div>
);
