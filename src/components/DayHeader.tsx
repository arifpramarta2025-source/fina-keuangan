import React from 'react';
import { ChevronRight } from 'lucide-react';
import { formatIDR } from '../utils/constants';
import { DateGroup, describeDay, formatDayTitle } from '../utils/dateGroups';

interface DayHeaderProps {
  group: DateGroup;
  /** Opens that day's own page; without it the heading is plain text. */
  onOpen?: (date: string) => void;
}

/** Heading above one day in the history: the date, then what came in and went out that day. */
export const DayHeader: React.FC<DayHeaderProps> = ({ group, onOpen }) => {
  const heading = describeDay(group.date);
  const weekday = [heading.weekday, heading.relative].filter(Boolean).join(' · ');

  const content = (
    <>
      <div className="flex items-center gap-2.5 min-w-0">
        {heading.day && (
          <span className="text-2xl font-bold leading-none text-slate-900 tabular-nums">
            {heading.day}
          </span>
        )}
        <div className="min-w-0 leading-tight">
          {weekday && <p className="text-xs font-semibold text-slate-700 truncate">{weekday}</p>}
          <p className="text-[11px] text-slate-500">{heading.monthYear}</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <div className="text-right text-xs font-semibold leading-tight whitespace-nowrap">
          {group.income > 0 && <p className="text-teal-600">+{formatIDR(group.income)}</p>}
          {group.expense > 0 && <p className="text-rose-700">-{formatIDR(group.expense)}</p>}
        </div>
        {onOpen && <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" aria-hidden />}
      </div>
    </>
  );

  const box =
    'w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 text-left';

  return onOpen ? (
    <button
      type="button"
      onClick={() => onOpen(group.date)}
      aria-label={`Buka rincian ${formatDayTitle(group.date)}`}
      className={`${box} hover:bg-slate-100 transition-colors`}
    >
      {content}
    </button>
  ) : (
    <div className={box}>{content}</div>
  );
};
