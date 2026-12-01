import test from 'node:test';
import assert from 'node:assert/strict';

import { pushDays } from './dailyPagesSync';
test('F7: a day the cloud already holds with the same pages is not sent again; a different count is', async () => {
  const calls: string[] = [];
  const realFetch = globalThis.fetch;
  (globalThis as any).fetch = async (u: string, init: any) => { calls.push(`${init?.method || 'GET'} ${String(u).split('/rest/v1/')[1]}`); return new Response('[{"revision":4}]', { status: 200, headers: { 'content-type': 'application/json' } }); };
  try {
    const cloud: any = { user_id: 'u', day: '2026-12-01', pages: 12, edited_at: '2026-12-01T01:00:00Z', device_id: 'd', edit_seq: 1, revision: 3, deleted_at: null };
    const slice: any = { dailyLog: { '2026-12-01': 12 }, dailyLogMeta: { '2026-12-01': { editedAt: Date.now(), deviceId: 'd2', editSeq: 7 } } };
    assert.equal(await pushDays('u', slice, ['2026-12-01'], [cloud]), true);
    assert.deepEqual(calls, []);
    slice.dailyLog['2026-12-01'] = 15;
    assert.equal(await pushDays('u', slice, ['2026-12-01'], [cloud]), true);
    assert.equal(calls.length, 1);
  } finally { (globalThis as any).fetch = realFetch; }
});
