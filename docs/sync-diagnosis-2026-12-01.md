# Sync diagnosis (2026-12-01, read-only: code + live database metadata, no row contents)

Goal (owner): signed in, EVERYTHING a user changes updates on the other device in real time, no conflicts, simple like other apps.

## What the database holds today (metadata only)
| table | rows | max revision | last write | note |
|---|---|---|---|---|
| user_library_books | 27 | 261 | 2026-12-01 (today) | status now/next/done/list, progress, rating: WORKING |
| user_sync_records `backup/main` | 3 | 48 | 2026-12-01 (today) | the whole-backup blob, one revision per account: the "conflict" source |
| user_library_preferences | 2 | 355 | 2026-11-18 | old shared JSON, still written: coverPicks, dailyLog, deviceSettings, garden, goal, hiddenBookIds, nookLook, onDeviceOverrides, profile, readingIntention, words |
| user_settings | 13 | 1,605 | 2026-11-14 | per-key records: garden, name_choices, nook_look, nook_toggles, profile_name, store_layout, theme. NO rows for goal, reading_intention, fonts |
| user_words | 7 | 1,282 | 2026-10-27 | per-word, ~180 writes per word |
| user_daily_pages | 6 | 7 | 2026-11-02 | per-day pages: nothing written for 29 days |
| user_shelves | 2 | 1 | 2026-10-29 | |
| user_book_annotations | 0 | | | highlights, quotes, notes never reached the table |
| user_profiles / user_sync_devices / user_reading_sessions | 0 | | | unused (name, photo and device list live only in the old JSON) |
Realtime publication includes every per-record table; it does NOT include user_profiles, user_sync_devices, user_sync_records.

## Root causes
1. **Three copies of the same data, each with its own revision**: the old preferences JSON, the whole-backup blob and the per-record tables. `garden`, `goal`, `words`, `nookLook`, profile are in two or three of them. A device compares revisions per copy, so "the cloud moved on" happens even with one device.
2. **Every UPDATE bumped `revision` and `updated_at`, even when nothing changed** (FIXED 2026-12-01, F7: see below; whether clients really re-sent identical data was not provable from metadata, the high revisions could also be real edits, but the trigger and a client guard now remove the possibility) (triggers `touch_user_sync_record` and `set_user_sync_record_updated_at` do not compare old and new). A client that re-sends the same value makes a realtime event, the other device re-pulls and may re-send: noise, ping-pong, false conflicts (revisions 1,605 on 13 settings rows, 1,282 on 7 words).
3. **Paths that stopped or never started**: per-day pages (stopped 2026-11-02), settings records (stopped 2026-11-14 while the old JSON kept moving to 11-18), annotations (0 rows), profile/photo (only in the old JSON), device list (0 rows).
4. **Some data has no per-item home yet**: cover picks, hidden books, on-device overrides, device settings, profile photo (HANDOFF F2): they still ride in the single shared JSON.

## Item map (what the owner listed)
| item | where it travels now | status |
|---|---|---|
| plants position, plants rewards, garden | settings `garden` (+ `nook_look`) AND the old JSON | double path; settings path quiet since 11-14 |
| clock, nook toggles | settings `nook_toggles` / `nook_look` (confirm which key holds the clock) | quiet since 11-14 |
| appearance (theme, fonts, store layout) | settings `theme`, `fonts`, `store_layout` | `fonts` never written |
| settings (goal, intention, name) | settings `goal`, `reading_intention`, `profile_name` | goal and intention have no rows |
| reading now / up next / finished, shelves of the library | `user_library_books.status` | WORKING (today) |
| reading-now page, progress | `user_library_books.reading_progress` | WORKING |
| pages today, page count on days, streak | `user_daily_pages` (streak is derived from the days) | stopped 11-02 |
| words | `user_words` (+ old JSON) | double path; heavy no-op writes |
| shelves, tags (My Library collections) | `user_shelves` / `user_shelf_books`; tags: confirm (`readlife.libcollections1`) | 2 shelves, last 10-29: confirm tags |
| highlights, quotes, notes | `user_book_annotations` | 0 rows: not syncing or none exist, check |
| cover picks, hidden books, profile photo, on-device overrides | the old shared JSON only | no per-item path |

## Tasks (also in HANDOFF Group F)
See F6-F13 there. Order: F7 (no-op writes) and F9 (find why daily pages and settings stopped) first, they are small and remove most noise; then F8 (one path per datum), F10/F11, F12/F13.

## F7 done (2026-12-01, owner go)
- Database: migration `20261201000001_sync_no_noop_revisions` (rollback in supabase/rollbacks). An update that changes only updated_at, revision, edited_at, device_id or edit_seq returns the old row: revision and updated_at stay. Tested in a rolled-back transaction on a real row: identical value = revision unchanged; changed value = bumped; tombstone = bumped. No data was changed.
- App: `sameAsCloud` (settings, words) and an equal-pages check (daily pages) skip a push when the cloud row already holds the value; tests added.

## F9 how to settle it (owner, 2 minutes)
"Quiet since" may only mean nothing was edited. On the iPhone: add pages for today, change the theme or move a plant. Then ask Claude to look at `user_daily_pages` and `user_settings` (metadata only): a new `updated_at` = the path works; none = a real fault, then read `usePersonalLibrarySync.ts` gating and the sync status.
