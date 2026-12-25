import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { FinancialSummary } from '../../types';
import { formatDateIndo, formatIDR } from '../../utils/constants';
import { barWidth, dailyScale } from '../../utils/dashboardMetrics';

/** How many days show before "Lihat ... Hari Lainnya". */
const VISIBLE_DAYS = 5;

interface DailyTrendCardProps {
  /** Figures of the chosen month. */
  summary: FinancialSummary;
  onSelectDay: (date: string) => void;
}

/** Income and spending per day, on one scale per direction so days can be compared. */
export const DailyTrendCard: React.FC<DailyTrendCardProps> = ({ summary, onSelectDay }) => {
  const [showAllDays, setShowAllDays] = useState(false);
  const scale = dailyScale(summary.dailyTrends);

  return (
    <div className="lg:col-span-7 p-6 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">Tren Arus Kas Harian</h3>
              <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium">
                Klik bar untuk rincian
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Panjang batang sebanding antarhari, terpisah untuk masuk dan keluar
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-500" />
              Masuk
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
              Keluar
            </span>
          </div>
        </div>

        {/* Visual Bar Chart */}
        <div className="pt-1">
          {summary.dailyTrends.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-400">
              Belum ada data transaksi harian
            </div>
          ) : (
            <div className="space-y-1.5">
              {(showAllDays ? summary.dailyTrends : summary.dailyTrends.slice(-VISIBLE_DAYS)).map(
                (d) => {
                  // One scale for the whole month: a longer bar is a larger amount.
                  const incomeWidth = barWidth(d.income, scale.maxIncome);
                  const expenseWidth = barWidth(d.expense, scale.maxExpense);

                  return (
                    <button
                      key={d.date}
                      type="button"
                      onClick={() => onSelectDay(d.date)}
                      className="w-full text-left p-2 -mx-2 rounded-xl hover:bg-slate-50 active:bg-slate-100 transition-all group cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                      title={`Klik untuk melihat rincian transaksi tanggal ${formatDateIndo(d.date)}`}
                    >
                      <div className="text-xs space-y-1.5">
                        <div className="flex items-center justify-between text-slate-600">
                          <span className="font-semibold text-slate-900 group-hover:text-teal-700 transition-colors flex items-center gap-1">
                            <span>{formatDateIndo(d.date)}</span>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-teal-600 group-hover:translate-x-0.5 transition-all opacity-0 group-hover:opacity-100" />
                          </span>
                          <span className="text-xs font-medium">
                            {d.income > 0 && (
                              <span className="text-teal-600">+{formatIDR(d.income)} </span>
                            )}
                            {d.expense > 0 && (
                              <span className="text-rose-600">-{formatIDR(d.expense)}</span>
                            )}
                          </span>
                        </div>
                        <div className="space-y-1">
                          {d.income > 0 && (
                            <div className="h-1.5 w-full bg-slate-100 group-hover:bg-slate-200/60 rounded-full overflow-hidden transition-colors">
                              <div
                                style={{ width: `${incomeWidth}%` }}
                                className="bg-teal-500 h-full rounded-full transition-all"
                              />
                            </div>
                          )}
                          {d.expense > 0 && (
                            <div className="h-1.5 w-full bg-slate-100 group-hover:bg-slate-200/60 rounded-full overflow-hidden transition-colors">
                              <div
                                style={{ width: `${expenseWidth}%` }}
                                className="bg-rose-400 h-full rounded-full transition-all"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                }
              )}

              {summary.dailyTrends.length > VISIBLE_DAYS && (
                <button
                  type="button"
                  onClick={() => setShowAllDays(!showAllDays)}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-800 transition-colors text-center w-full pt-1.5 cursor-pointer"
                >
                  {showAllDays
                    ? `Tampilkan ${VISIBLE_DAYS} Hari Terakhir`
                    : `Lihat ${summary.dailyTrends.length - VISIBLE_DAYS} Hari Lainnya`}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
        <span>Sisa Kas Bersih Periode:</span>
        <span className="font-bold text-slate-900">{formatIDR(summary.netCashflow)}</span>
      </div>
    </div>
  );
};
