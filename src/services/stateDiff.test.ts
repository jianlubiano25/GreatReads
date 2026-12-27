import test from 'node:test';
import assert from 'node:assert/strict';
import { compareBackups, differs, mergeBackups } from './stateDiff';

const local = { customBooks: [{ id: 'a', title: 'A' }], status: { a: 'now' }, currentPage: { a: 10 }, ratings: {}, highlights: { b5: [{ id: 'h1', text: 'mine' }] }, notes: { a: 'my note' }, words: [{ id: 'w1', word: 'solace', isLearned: false }], dailyLog: { '2026-10-01': 10 }, hiddenBookIds: {} };
const cloud = { customBooks: [{ id: 'a', title: 'A' }, { id: 'c', title: 'C' }, { id: 'gone', title: 'Gone' }], status: { a: 'done', c: 'list' }, currentPage: { a: 240 }, ratings: { a: 4 }, highlights: { b5: [{ id: 'h1', text: 'mine' }, { id: 'h2', text: 'Piranesi quote' }] }, notes: { a: 'cloud note', c: 'only cloud' }, words: [{ id: 'w1', word: 'solace', isLearned: true }, { id: 'w2', word: 'wade', isLearned: false }], dailyLog: { '2026-10-01': 30, '2026-10-02': 5 }, hiddenBookIds: { gone: true } };
const J = (o: unknown) => JSON.stringify(o);

test('compare says exactly what is only here, only in the other copy, or different', () => {
  const rows = compareBackups(J(local), J(cloud))!;
  const by = Object.fromEntries(rows.map(r => [r.label, r]));
  assert.deepEqual(by['Library books'], { label: 'Library books', onlyHere: 0, onlyOther: 2, different: 1 });
  assert.equal(by['Quotes & highlights'].onlyOther, 1);
  assert.deepEqual([by['Notes'].onlyOther, by['Notes'].different], [1, 1]);
  assert.deepEqual([by['Words'].onlyOther, by['Words'].different], [1, 1]);
  assert.deepEqual([by['Reading days'].onlyOther, by['Reading days'].different], [1, 1]);
  assert.equal(differs(rows), true);
  assert.equal(differs(compareBackups(J(local), J(local))!), false);
  assert.equal(compareBackups('not json', J(cloud)), null);
});

test('merge keeps everything from both: quotes, books, words, notes, the larger page and day count; a book removed on purpose stays removed', () => {
  const m = JSON.parse(mergeBackups(J(local), J(cloud))!);
  assert.deepEqual(m.customBooks.map((b: any) => b.id), ['a', 'c'], '"gone" was hidden in the cloud copy on purpose');
  assert.deepEqual(m.highlights.b5.map((h: any) => h.id), ['h1', 'h2'], 'the Piranesi quote comes back');
  assert.equal(m.status.a, 'now', 'this device wins a clash on a single value');
  assert.equal(m.status.c, 'list');
  assert.equal(m.currentPage.a, 240);
  assert.equal(m.dailyLog['2026-10-01'], 30);
  assert.equal(m.dailyLog['2026-10-02'], 5);
  assert.ok(m.notes.a.includes('my note') && m.notes.a.includes('cloud note'));
  assert.equal(m.notes.c, 'only cloud');
  assert.deepEqual(m.words.map((w: any) => [w.id, w.isLearned]), [['w1', true], ['w2', false]]);
  assert.equal(mergeBackups(J(local), 'oops'), null);
});

test('merging a copy with itself changes nothing', () => {
  const m = JSON.parse(mergeBackups(J(local), J(local))!);
  assert.deepEqual(m.highlights, local.highlights);
  assert.equal(m.notes.a, 'my note');
  assert.equal(m.customBooks.length, 1);
});
