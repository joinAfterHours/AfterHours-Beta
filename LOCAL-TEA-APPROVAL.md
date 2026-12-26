# Local Tea development migration review

Development project `after-hours-dev` (`opomprhzssywgbwbninf`). This package is for review. No SQL was applied.

## Preflight

The development catalog contains `public.ah_local_settings`. It returned no public functions prefixed `ah_local_`. The checked-in migration `supabase/migrations/20261225160000_local_tea_location.sql` covers member location only. Do not replay it. Its owner policy is created by name and would collide if already present.

Before approving a discussion release, attach the versioned SQL and expected function signatures for feed, posts, comments, reactions, saved posts, reporting and moderation. Confirm the related storage and Edge Function dependencies. The preview currently contains hardcoded Local Tea upload URLs for the production Supabase project. Resolve those endpoints before any development attachment test.

## Apply and verify after approval

1. Capture a development schema snapshot and record row counts for any existing relations in the proposed migration. Reconcile the installed location policy with the tracked file.
2. Review function grants, authentication, definer search paths, moderation checks and RLS for the exact proposed discussion schema. Dry-run forward and rollback SQL against a disposable database.
3. In development, use disposable owner and visitor accounts to exercise location isolation, neighborhood feed, posts, comments, reactions, saved items, reports and moderator access. Check all three roles for expected access boundaries before broadening the rollout.

## Rollback

Roll back the application release first if it depends on new database objects. Use the reviewed discussion down migration once the corresponding forward SQL is available. Export any new member data first. Review dependencies explicitly and avoid cascading drops.

For the existing location-only migration, reverting the application code is the data-preserving default. The SQL below is a destructive schema rollback for a disposable database where that migration created the table and where exports and dependencies have already been reviewed. It requires separate approval and must not be run against the current development project during this pass.

```sql
begin;
drop table public.ah_local_settings restrict;
commit;
```
