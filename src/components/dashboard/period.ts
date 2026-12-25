import { getLocalDateString } from '../../utils/constants';
import { monthLabel } from '../../utils/finnContext';

/** Whether a YYYY-MM month is the one running today on this device. */
export function isRunningMonth(month: string): boolean {
  return month === getLocalDateString().slice(0, 7);
}

/** How a sentence refers to the month on screen: "bulan ini" or "Oktober 2026". */
export function periodPhrase(month: string): string {
  return isRunningMonth(month) ? 'bulan ini' : monthLabel(month);
}
