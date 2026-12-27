/**
 * Compare two copies of the same reader's data (this device, the cloud backup or a safety copy) and merge them WITHOUT losing anything. Pure; works on the backup JSON text.
 * compareBackups: what is only here, only in the other copy, or different, per kind of data (library books, quotes, notes, words, reading days).
 * mergeBackups: everything from both. This device wins a clash on a single value (status, rating, page of a book), EXCEPT that nothing is ever dropped:
 *   books, quotes and words from either side are all kept; a note that differs is kept in full from both (the other copy's text is added under a divider);
 *   a day's pages and a book's current page take the larger number; a book the cloud copy had hidden (removed on purpose) is not brought back.
 */
type Obj = Record<string, any>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const parse = (json: string): Obj | null => { try { const v = JSON.parse(json); return v && typeof v === 'object' ? (v as Obj) : null; } catch { return null; } };

export interface DiffRow { label: string; onlyHere: number; onlyOther: number; different: number }

const tally = (label: string, here: Map<string, string>, other: Map<string, string>): DiffRow => {
  let onlyHere = 0, onlyOther = 0, different = 0;
  for (const [k, v] of here) { if (!other.has(k)) onlyHere++; else if (other.get(k) !== v) different++; }
  for (const k of other.keys()) if (!here.has(k)) onlyOther++;
  return { label, onlyHere, onlyOther, different };
};

const booksOf = (s: Obj) => new Map(arr(s.customBooks).map(b => [String(b?.id), `${s.status?.[String(b?.id)] ?? ''}|${s.ratings?.[String(b?.id)] ?? ''}`] as [string, string]));
const quotesOf = (s: Obj) => { const m = new Map<string, string>(); for (const [book, list] of Object.entries(obj(s.highlights))) for (const h of arr(list)) if (h?.id) m.set(`${book}:${h.id}`, String(h.text ?? '')); return m; };
const notesOf = (s: Obj) => new Map(Object.entries(obj(s.notes)).filter(([, v]) => typeof v === 'string' && v.trim()).map(([k, v]) => [k, String(v)] as [string, string]));
const wordsOf = (s: Obj) => new Map(arr(s.words).filter(w => w?.id).map(w => [String(w.id), `${w.word}|${w.isLearned ? 1 : 0}`] as [string, string]));
const daysOf = (s: Obj) => new Map(Object.entries(obj(s.dailyLog)).filter(([, v]) => Number(v) > 0).map(([k, v]) => [k, String(v)] as [string, string]));

export function compareBackups(here: string, other: string): DiffRow[] | null {
  const a = parse(here), b = parse(other);
  if (!a || !b) return null;
  return [tally('Library books', booksOf(a), booksOf(b)), tally('Quotes & highlights', quotesOf(a), quotesOf(b)), tally('Notes', notesOf(a), notesOf(b)), tally('Words', wordsOf(a), wordsOf(b)), tally('Reading days', daysOf(a), daysOf(b))];
}
export const differs = (rows: readonly DiffRow[]) => rows.some(r => r.onlyHere || r.onlyOther || r.different);

const DIVIDER = '\n\n— from your other copy —\n';

/** The merged backup JSON text (this device's file with the union applied), or null when either side cannot be read. */
export function mergeBackups(here: string, other: string): string | null {
  const a = parse(here), b = parse(other);
  if (!a || !b) return null;
  const out: Obj = { ...a };
  const hiddenOther = obj(b.hiddenBookIds);
  // books: all of this device's, plus the other copy's that this device does not have and that were not removed on purpose
  const have = new Set(arr(a.customBooks).map(x => String(x?.id)));
  const added = arr(b.customBooks).filter(x => x?.id !== undefined && !have.has(String(x.id)) && !hiddenOther[String(x.id)]);
  out.customBooks = [...arr(a.customBooks), ...added];
  const addedIds = added.map(x => String(x.id));
  // per-book records: this device's value stays; a missing one is filled from the other copy; pages take the larger number
  for (const field of ['status', 'totalPages', 'ratings', 'history', 'onDeviceOverrides'] as const) out[field] = { ...obj(b[field]), ...obj(a[field]) };
  const pages: Obj = { ...obj(a.currentPage) };
  for (const [k, v] of Object.entries(obj(b.currentPage))) pages[k] = Math.max(Number(pages[k]) || 0, Number(v) || 0);
  out.currentPage = pages;
  void addedIds;
  // quotes: the union by id
  const hl: Obj = {};
  for (const book of new Set([...Object.keys(obj(a.highlights)), ...Object.keys(obj(b.highlights))])) {
    const seen = new Set<string>(), list: any[] = [];
    for (const h of [...arr(obj(a.highlights)[book]), ...arr(obj(b.highlights)[book])]) { const key = String(h?.id ?? h?.text); if (h && !seen.has(key)) { seen.add(key); list.push(h); } }
    if (list.length) hl[book] = list;
  }
  out.highlights = hl;
  // notes: keep both texts when they differ
  const notes: Obj = { ...obj(a.notes) };
  for (const [k, v] of Object.entries(obj(b.notes))) {
    const mine = typeof notes[k] === 'string' ? notes[k] : '';
    if (typeof v !== 'string' || !v.trim()) continue;
    notes[k] = !mine.trim() ? v : mine.includes(v.trim()) ? mine : v.includes(mine.trim()) ? v : `${mine}${DIVIDER}${v}`;
  }
  out.notes = notes;
  // words: union by id; learned if learned in either
  const words = new Map<string, any>();
  for (const w of arr(a.words)) if (w?.id) words.set(String(w.id), w);
  for (const w of arr(b.words)) if (w?.id) { const mine = words.get(String(w.id)); if (!mine) words.set(String(w.id), w); else if (w.isLearned && !mine.isLearned) words.set(String(w.id), { ...mine, isLearned: true }); }
  out.words = [...words.values()];
  // reading days: the larger number of pages
  const days: Obj = { ...obj(a.dailyLog) };
  for (const [k, v] of Object.entries(obj(b.dailyLog))) days[k] = Math.max(Number(days[k]) || 0, Number(v) || 0);
  out.dailyLog = days;
  return JSON.stringify(out, null, 2);
}
