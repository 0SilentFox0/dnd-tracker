import { referencedObjectNames } from './object-references';

import 'server-only';
import { WORLD_MAPS_BUCKET } from '@/lib/constants/campaign/world';
import { USER_DICE_IMAGES_BUCKET } from '@/lib/constants/media/dice-style';
import { BATTLE_MUSIC_BUCKET } from '@/lib/constants/media/music';
import { SCENE_SLIDES_BUCKET } from '@/lib/constants/media/show';
import { SOUNDBOARD_BUCKET } from '@/lib/constants/media/soundboard';
import { UPLOAD_ORPHAN_MIN_AGE_MS } from '@/lib/constants/platform/upload-limits';
import { prisma } from '@/lib/db';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingBucket } from '@/lib/supabase/buckets';
import { BATTLE_MAPS_BUCKET } from '@/lib/supabase/storage/battle-map-storage';
import { listEntries, type StorageBucket } from '@/lib/supabase/storage/list-entries';
import { removeObjects } from '@/lib/supabase/storage/remove-objects';
import { logger } from '@/lib/utils/common/logger';

/** Buckets of signed uploads with one folder per owner. `user-avatars` is absent: its reference lives in Supabase Auth, and each commit clears it. */
const OWNER_KIND = {
    [BATTLE_MUSIC_BUCKET]: 'campaign',
    [SCENE_SLIDES_BUCKET]: 'campaign',
    [WORLD_MAPS_BUCKET]: 'campaign',
    [BATTLE_MAPS_BUCKET]: 'campaign',
    [SOUNDBOARD_BUCKET]: 'user',
    [USER_DICE_IMAGES_BUCKET]: 'user',
} as const;

type SweptBucket = keyof typeof OWNER_KIND;

const SWEPT_BUCKETS = Object.keys(OWNER_KIND) as SweptBucket[];

const UPLOAD_NAME = /^[a-f0-9]{32}\.[a-z0-9]+$/;

const REMOVE_CHUNK = 100;

async function knownOwners(
    kind: (typeof OWNER_KIND)[SweptBucket],
    ids: string[]
): Promise<string[]> {
    const query = { where: { id: { in: ids } }, select: { id: true } };

    const rows = await (kind === 'user'
        ? prisma.user.findMany(query)
        : prisma.campaign.findMany(query));

    return rows.map((r) => r.id);
}

async function ownerFolders(storage: StorageBucket): Promise<string[]> {
    try {
        return (await listEntries(storage, ''))
            .filter((e) => e.id === null)
            .map((e) => e.name);
    } catch (error) {
        if (error instanceof Error && isMissingBucket(error)) return [];

        throw error;
    }
}

type Upload = Awaited<ReturnType<typeof listEntries>>[number];

// an unknown date is NaN, which is never old enough
const lastChange = (f: Upload) =>
    Math.max(Date.parse(f.created_at ?? ''), Date.parse(f.updated_at ?? ''));

// Storage is shared with local databases, whose rows this search cannot see
const deletionEnabled = () => process.env.UPLOAD_SWEEP_DELETE === 'true';

type StaleUpload = { bucket: SweptBucket; path: string; name: string };

const storageOf = (bucket: SweptBucket) =>
    createAdminClient().storage.from(bucket);

/** Uploads of one bucket old enough to be orphans; only folders of owners in this database are opened. */
async function staleUploads(
    bucket: SweptBucket,
    now: number
): Promise<{ stale: StaleUpload[]; failed: number }> {
    const stale: StaleUpload[] = [];

    let failed = 0;

    try {
        const storage = storageOf(bucket);

        const owners = await knownOwners(
            OWNER_KIND[bucket],
            await ownerFolders(storage)
        );

        for (const owner of owners) {
            try {
                for (const f of await listEntries(storage, owner))
                    if (
                        UPLOAD_NAME.test(f.name) &&
                        now - lastChange(f) >= UPLOAD_ORPHAN_MIN_AGE_MS
                    )
                        stale.push({
                            bucket,
                            path: `${owner}/${f.name}`,
                            name: f.name,
                        });
            } catch (error) {
                failed += 1;
                logger.warn('[uploads] list failed', { bucket, owner }, error);
            }
        }
    } catch (error) {
        failed += 1;
        logger.warn('[uploads] bucket failed', { bucket }, error);
    }

    return { stale, failed };
}

/** Finds signed uploads that are old enough and that no row of the database mentions; removes them only with UPLOAD_SWEEP_DELETE=true, otherwise logs the list. */
export async function sweepOrphanUploads({
    now = Date.now(),
    signal,
}: { now?: number; signal?: AbortSignal } = {}): Promise<{
    orphans: number;
    deleted: number;
    failed: number;
}> {
    const found = await Promise.all(
        SWEPT_BUCKETS.map((bucket) => staleUploads(bucket, now))
    );

    const stale = found.flatMap((f) => f.stale);

    const total = {
        orphans: 0,
        deleted: 0,
        failed: found.reduce((sum, f) => sum + f.failed, 0),
    };

    if (stale.length === 0) return total;

    const referenced = await referencedObjectNames(
        stale.map((f) => f.name),
        signal
    );

    const remove = deletionEnabled();

    for (const bucket of SWEPT_BUCKETS) {
        const orphans = stale
            .filter((f) => f.bucket === bucket && !referenced.has(f.name))
            .map((f) => f.path);

        total.orphans += orphans.length;

        for (let i = 0; i < orphans.length; i += REMOVE_CHUNK) {
            const paths = orphans.slice(i, i + REMOVE_CHUNK);

            signal?.throwIfAborted();

            if (remove) {
                const { error } = await removeObjects(
                    storageOf(bucket),
                    paths
                );

                if (error) {
                    total.failed += paths.length;
                    logger.warn('[uploads] remove failed', { bucket }, error);
                    continue;
                }

                total.deleted += paths.length;
            }

            logger.info(`[uploads] orphans ${remove ? 'removed' : 'found'}`, {
                bucket,
                paths,
            });
        }
    }

    return total;
}
