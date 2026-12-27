/**
 * Pages of a book you mark Finished (pure). Tapping Finished means you reached the last page, so the book's progress becomes its page count instead of staying at the
 * last number you typed (10 of 240). Only the book's own progress changes: today's "pages read" and the streak are NOT inflated by pages you did not log on a day,
 * and a book whose page count is unknown, or that is already at the end, is left exactly as it is.
 */
import type { ReadingState } from '../types';
import { withEdits } from './editTimes';

export function finishBookProgress(prev: ReadingState, bookId: string | number, knownPageCount = 0): ReadingState {
  const id = String(bookId);
  const total = Math.max(prev.totalPages[id] || 0, knownPageCount || 0);
  if (!total || (prev.currentPage[id] || 0) >= total) return prev;
  return withEdits({ ...prev, currentPage: { ...prev.currentPage, [id]: total }, totalPages: { ...prev.totalPages, [id]: total } }, 'progress', [id]);
}
