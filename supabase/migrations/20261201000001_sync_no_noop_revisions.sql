-- F7 (owner go 2026-12-01): an UPDATE that changes nothing but bookkeeping columns no longer bumps `revision` / `updated_at`.
-- Before: every update raised the revision, even with identical data, so a device that re-sent a value woke every other device (realtime event + new revision) and could ping-pong.
-- Now: if the row differs only in updated_at, revision, edited_at, device_id or edit_seq, the trigger returns the OLD row (revision and updated_at stay). A changed value, a tombstone (deleted_at) or any other column still bumps as before.
-- Affects the user_* sync tables that use these two functions (annotations, daily_pages, library_books, library_preferences, reading_sessions, settings, shelf_books, shelves, sync_devices, sync_records, words). No data is changed by this migration.
-- Rollback: supabase/rollbacks/20261201000001_sync_no_noop_revisions.rollback.sql
create or replace function public.touch_user_sync_record() returns trigger language plpgsql set search_path to '' as $f$
begin
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'updated_at' - 'revision' - 'edited_at' - 'device_id' - 'edit_seq') is not distinct from (to_jsonb(old) - 'updated_at' - 'revision' - 'edited_at' - 'device_id' - 'edit_seq') then
    return old;
  end if;
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.revision is not null then
    new.revision := old.revision + 1;
  end if;
  return new;
end;
$f$;
create or replace function public.set_user_sync_record_updated_at() returns trigger language plpgsql set search_path to '' as $f$
begin
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'updated_at' - 'revision' - 'edited_at' - 'device_id' - 'edit_seq') is not distinct from (to_jsonb(old) - 'updated_at' - 'revision' - 'edited_at' - 'device_id' - 'edit_seq') then
    return old;
  end if;
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.revision := greatest(old.revision + 1, new.revision);
  end if;
  return new;
end;
$f$;
