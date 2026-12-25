import React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { ComparedFigure } from '../utils/dashboardMetrics';
import { formatIDR } from '../utils/constants';

interface MonthComparisonRowProps {
  label: string;
  figure: ComparedFigure;
  /** Income is better when it rises, spending when it falls. */
  goodWhen: 'up' | 'down';
}

/** One figure of the chosen month next to the same figure of the month before. */
export const MonthComparisonRow: React.FC<MonthComparisonRowProps> = ({
  label,
  figure,
  goodWhen,
}) => {
  const { current, previous, changePercent } = figure;
  const direction = current > previous ? 'up' : current < previous ? 'down' : 'flat';
  const Icon = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : Minus;
  const tone =
    direction === 'flat'
      ? 'text-slate-300'
      : direction === goodWhen
        ? 'text-emerald-300'
        : 'text-rose-300';
  const change =
    changePercent === null
      ? previous === 0 && current === 0
        ? 'Sama-sama nol'
        : 'Sebelumnya nol'
      : direction === 'flat'
        ? 'Sama'
        : `${direction === 'up' ? 'Naik' : 'Turun'} ${Math.abs(changePercent)}%`;

  return (
    <div
      className="px-3 py-2 rounded-xl bg-white/5 border border-white/10"
      aria-label={`Perbandingan ${label}`}
    >
      <dt className="text-xs text-slate-300">{label}</dt>
      <dd className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-sm font-bold text-white">{formatIDR(current)}</span>
        <span className={`flex items-center gap-1 text-xs font-semibold ${tone}`}>
          <Icon className="w-3.5 h-3.5" />
          {change}
          <span className="font-normal text-slate-400">dari {formatIDR(previous)}</span>
        </span>
      </dd>
    </div>
  );
};
