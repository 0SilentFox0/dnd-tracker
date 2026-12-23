# Runbook: switching from free to paid tiers

Source of truth for capacity values: `lib/config/capacity.ts` (`CAPACITY_PROFILE=free|paid`, any field overridden by `CAP_<NAME>`). Dashboard scales and alert thresholds follow `OPS_TIER_<PROVIDER>=paid` (`lib/ops/limits.ts`). Env changes in Vercel need a redeploy to apply.

## Trigger → action

| Trigger on `/ops` | Action | What to change | How to verify |
|---|---|---|---|
| `db.connections` ratio > 0.7 for 2 min, or any `db.pool_timeout` | Raise the Supabase compute size (https://supabase.com/dashboard/project/_/settings/compute-and-disk), then raise the per-instance pool | Vercel env: `CAPACITY_PROFILE=paid` (pool 15) or `PRISMA_CONNECTION_LIMIT=<n>`; keep `n × instances` below `db.max_connections` | `db.max_connections` gauge grew; `db.pool_timeout` stays 0 for an hour |
| `db.size` > 70% of the plan limit | Upgrade the Supabase plan or prune metrics/media | `OPS_TIER_SUPABASE=paid` after the upgrade | Limit gauge shows the new ceiling |
| `pusher.messages_day` > 70% or `pusher.trigger_fail` | Upgrade Pusher (https://pusher.com/channels/pricing) or move to a self-hosted Pusher-protocol server (Soketi) | Server: `PUSHER_HOST`, `PUSHER_PORT`, `PUSHER_USE_TLS`; client: `NEXT_PUBLIC_PUSHER_WS_HOST`, `NEXT_PUBLIC_PUSHER_WS_PORT`, `NEXT_PUBLIC_PUSHER_FORCE_TLS`; `OPS_TIER_PUSHER=paid` for a plan upgrade | Open a battle in two tabs, a delta arrives without polling; `pusher.trigger{result=fail}` stays 0 |
| `provider.cloudflare.requests_day` > 70% | Workers Paid plan (https://developers.cloudflare.com/workers/platform/pricing/) | `OPS_TIER_CLOUDFLARE=paid` | Gauge limit changes |
| `ratelimit.degraded` > 0 | Upstash Redis is down or missing: expensive scopes answer 503 in production. Restore the Redis env (`UPSTASH_REDIS_REST_URL/TOKEN`) or upgrade the plan (https://upstash.com/pricing) | `OPS_TIER_UPSTASH=paid` after an upgrade | `ratelimit.degraded` returns to 0 |
| Vercel function limits, bandwidth or build minutes | Vercel Pro (https://vercel.com/pricing) | `OPS_TIER_VERCEL=paid` | Limit gauge changes |
| Supabase/Vercel egress near the monthly cap | Serve images through `next/image`, recompress slides/images (`scripts/ops/recompress-images.ts`: dry-run first (it still downloads every object, i.e. costs egress), `--apply` backs up originals locally), move media to R2 | see `docs/product/infra-prod-plan-2026-10-28.md` | Egress gauge trend flattens |
| More than one app instance (Vercel Pro scaling, VPS) | Shared Next cache handler on Redis. Reference caches already key on `contentVersion`, so correctness no longer depends on `revalidateTag` across instances; the handler only recovers the hit rate | `cacheHandler` in `next.config` (not wired yet) | Reference reads hit across instances |
| `battle.p95` high with slow-query list full of lock waits | Do not add an advisory lock blindly: first check `battle.conflict_rate`: P4 measured 0 % (< 2 %), so no lock was added; alert warns at 2 % | n/a | n/a |

## Heavy jobs and batching

`CAP_MAX_HEAVY_JOBS_PER_INSTANCE` limits concurrent import/publish/copy per instance (extra requests get 503 + `Retry-After: 5`).  Bulk `content-import` (500 rows ≈ 2–6 s) shares the same limit. `CAP_COPY_TARGETS_BATCH` sets how many target campaigns one content-copy request handles; the client continues through `next`.

## If the database is unreachable

1. `/ops` alert `db.unreachable` or the watchdog "app down" message arrives.
2. Check the Supabase status page and project dashboard (paused free projects must be restored there).
3. Check `DATABASE_URL` (pooler, port 6543) and `DIRECT_URL` in Vercel env; a rotated password breaks both.
4. If pool exhaustion rather than outage (`db.pool_timeout` without `db.unreachable`): temporarily raise `PRISMA_CONNECTION_LIMIT` or shed load (pause heavy jobs via `CAP_MAX_HEAVY_JOBS_PER_INSTANCE=1`).
5. Battles keep working on cached client state; Pusher deltas stop with the writes, polling backs off by itself (`CAP_POLL_BACKOFF_MAX_MS`).
6. After recovery confirm `collector.heartbeat` is fresh and alerts resolved.

## After any upgrade

Set `OPS_TIER_<PROVIDER>=paid` so dashboard scales and alert thresholds use the new limits, redeploy, then confirm the numbers on `/ops`.

## Backup and restore drill (2026-11-25)

Done against production read-only; restored into a separate **local** Postgres 17 database (`restore_drill`), not a second Supabase project (that step is still untested).

1. Backup: `BACKUP_DATABASE_URL="$DIRECT_URL" ./scripts/db/backup-database.sh` (pooler session URL from `.env.production-db.local`) → `.migration-backup/backup_*.sql`, data-only `public` + `auth`, 25 MB, 12 s. The file contains Auth password hashes: keep it private and delete it after a drill.
2. Restore: empty database → `DATABASE_URL=<new> DIRECT_URL=<new> pnpm exec prisma migrate deploy` → `PGOPTIONS='-c session_replication_role=replica' psql <new> -f backup.sql`, 3 s. Only the 28 `auth.*` errors (no `auth` schema outside Supabase; the syntax errors that follow are the data lines of those COPY blocks); on a real Supabase target the `auth` schema exists. This is a record of the drill, not the way to restore: a plain `psql -f` has no confirmation and no single transaction, use the script from the next section.
3. Verification: 90 of 91 `public` tables have equal row counts; `ops_metric_buckets` differs only by writes made after the backup; `_prisma_migrations` is doubled because the dump re-inserts history onto an already migrated schema (`restore-backup-to-supabase.sh` skips that block and keeps the target's own history). Row-content MD5 over `to_jsonb(row)` is identical for campaigns, characters, units, spells, artifacts, battle scenes/events, scenario pages, users, campaign members. Compare with `to_jsonb`, not `row::text`: prod column order differs from the migration order.
4. Not covered: Storage buckets (images/audio are not in the dump), restore into a second Supabase project, the app booted against the restored database, restore time at production volume. Recovery time at current size: minutes.

### Restoring over a live database (drill 2026-12-23)

`RESTORE_DATABASE_URL=<target, port 5432> ./scripts/db/restore-backup-to-supabase.sh --clean <backup.sql>`

- The script prints host, port, database and backup file, then requires typing the host. On a Supabase pooler the host is shared by the whole region: check the project ref line too.
- TRUNCATE (every `public` and `auth` table found in the target, except the two migration-history tables) and the import are one transaction. Any error leaves the target as it was.
- The target must have the same migrations as the backup. An older backup may load into a newer schema, but data migrations that ran in between are not replayed.
- A table outside `public`/`auth` with a foreign key into them stops the restore instead of being emptied by CASCADE.
- Drilled on local Postgres 17 (109 `public` tables plus a minimal `auth` schema, 28 MB, 2 s): row counts and content hashes of all tables equal the source; a broken row, a wrong host and a populated target without `--clean` each left the target unchanged.
- Still untested: a real Supabase target, i.e. whether its `postgres` role may TRUNCATE and COPY every `auth.*` table and set `session_replication_role`. A missing privilege aborts the restore without changes.
