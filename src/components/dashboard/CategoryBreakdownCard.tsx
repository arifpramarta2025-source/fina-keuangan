import React, { useState } from 'react';
import { ChevronRight, Sparkles } from 'lucide-react';
import { CategoryStat } from '../../types';
import { formatIDR } from '../../utils/constants';

/** How many categories show before "Lihat ... Kategori Lainnya". */
const VISIBLE_CATEGORIES = 5;

interface CategoryBreakdownCardProps {
  /** Spending per category for the chosen month, largest first. */
  categories: CategoryStat[];
  onSelectCategory: (category: string) => void;
  onAskFinn: () => void;
}

/** Where the month's spending went, by category. */
export const CategoryBreakdownCard: React.FC<CategoryBreakdownCardProps> = ({
  categories,
  onSelectCategory,
  onAskFinn,
}) => {
  const [showAllCategories, setShowAllCategories] = useState(false);

  return (
    <div className="lg:col-span-5 p-6 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">Distribusi Kategori</h3>
            <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium">
              Klik bar untuk rincian pos
            </span>
          </div>
          <span className="text-xs text-slate-500">{categories.length} kategori</span>
        </div>

        <div className="space-y-1.5 pt-1">
          {(showAllCategories ? categories : categories.slice(0, VISIBLE_CATEGORIES)).map((cat) => (
            <button
              key={cat.category}
              type="button"
              onClick={() => onSelectCategory(cat.category)}
              className="w-full text-left p-2 -mx-2 rounded-xl hover:bg-slate-50 active:bg-slate-100 transition-all group cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              title={`Klik untuk melihat rincian pos pengeluaran kategori ${cat.category}`}
            >
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5 min-w-0 text-slate-800 font-semibold group-hover:text-blue-900 transition-colors">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 group-hover:scale-110 transition-transform"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="truncate">{cat.category}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all opacity-0 group-hover:opacity-100 shrink-0" />
                  </span>
                  <span className="shrink-0 whitespace-nowrap font-bold text-slate-900">
                    {formatIDR(cat.amount)}{' '}
                    <span className="font-normal text-slate-400">
                      ({cat.percentage.toFixed(0)}%)
                    </span>
                  </span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 group-hover:bg-slate-200/60 rounded-full overflow-hidden transition-colors">
                  <div
                    style={{
                      width: `${cat.percentage}%`,
                      backgroundColor: cat.color,
                    }}
                    className="h-full rounded-full transition-all"
                  />
                </div>
              </div>
            </button>
          ))}

          {categories.length > VISIBLE_CATEGORIES && (
            <button
              type="button"
              onClick={() => setShowAllCategories(!showAllCategories)}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 transition-colors text-center w-full pt-1.5 cursor-pointer"
            >
              {showAllCategories
                ? `Tampilkan ${VISIBLE_CATEGORIES} Kategori Teratas`
                : `Lihat ${categories.length - VISIBLE_CATEGORIES} Kategori Lainnya`}
            </button>
          )}
        </div>
      </div>

      <button
        onClick={onAskFinn}
        className="mt-4 w-full p-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-900 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
      >
        <Sparkles className="w-3.5 h-3.5 text-blue-600" />
        <span>Minta Finn Analisis Kategori Boros</span>
      </button>
    </div>
  );
};
