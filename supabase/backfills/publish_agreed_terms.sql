-- Rule (owner go 2026-12-01 in chat, item 1): a vocabulary term suggested for a PUBLISHED book by two or more different providers
-- (apple, google, openlibrary, hardcover) is published (status approved). Status change only: fill-only, reversible (set back to 'candidate'), nothing deleted.
-- Rerunnable: it only touches rows still at 'candidate'. PREVIEW FIRST: run the select, then the update.
-- 2026-12-01 preview: 210 term pairs on 108 books (genre 172, subject 27, subgenre 11). NOT yet applied (database tools were unavailable that turn).
with agreed as (
  select wt.work_id, wt.term_id
  from public.catalog_work_terms wt
  join public.catalog_works w on w.id = wt.work_id and w.status = 'published'
  join public.catalog_terms t on t.id = wt.term_id and t.status = 'active'
  where wt.status = 'candidate' and wt.source in ('apple', 'google', 'openlibrary', 'hardcover')
  group by 1, 2 having count(distinct wt.source) >= 2)
-- preview:
select count(*) as agreed_pairs, count(distinct work_id) as books from agreed;

-- apply (uncomment):
-- with agreed as (...same as above...)
-- update public.catalog_work_terms wt set status = 'approved'
--   from agreed a where wt.work_id = a.work_id and wt.term_id = a.term_id and wt.status = 'candidate';
