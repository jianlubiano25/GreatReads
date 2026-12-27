import test from 'node:test';
import assert from 'node:assert/strict';
import { finishBookProgress } from './bookProgress';
import type { ReadingState } from '../types';

const base = (o: Partial<ReadingState>): ReadingState => ({ status: {}, currentPage: {}, totalPages: {}, dailyLog: { '2026-10-20': 10 }, editTimes: {}, ...o } as unknown as ReadingState);

test('Finished takes the book to its last page without touching the daily log', () => {
  const next = finishBookProgress(base({ currentPage: { a: 10 }, totalPages: { a: 240 } }), 'a');
  assert.equal(next.currentPage.a, 240);
  assert.deepEqual(next.dailyLog, { '2026-10-20': 10 });
  assert.ok((next.editTimes as Record<string, number>)['progress:a'] > 0, 'stamped, so another device\'s older page cannot undo it');
});

test('the page count of the book is used when no total was saved; an unknown count or a finished book changes nothing', () => {
  assert.equal(finishBookProgress(base({ currentPage: { b: 3 } }), 'b', 320).currentPage.b, 320);
  assert.equal(finishBookProgress(base({}), 'c', 0).currentPage.c, undefined);
  const done = base({ currentPage: { d: 240 }, totalPages: { d: 240 } });
  assert.equal(finishBookProgress(done, 'd'), done);
});
