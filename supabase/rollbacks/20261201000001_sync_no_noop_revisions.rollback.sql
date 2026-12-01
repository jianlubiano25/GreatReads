create or replace function public.touch_user_sync_record() returns trigger language plpgsql set search_path to '' as $f$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.revision is not null then
    new.revision := old.revision + 1;
  end if;
  return new;
end;
$f$;
create or replace function public.set_user_sync_record_updated_at() returns trigger language plpgsql set search_path to '' as $f$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.revision := greatest(old.revision + 1, new.revision);
  end if;
  return new;
end;
$f$;
