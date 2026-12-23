import { referencedObjectNames } from './object-references';

import 'server-only';
import { USER_DICE_IMAGES_BUCKET } from '@/lib/constants/dice-style';
import { BATTLE_MUSIC_BUCKET } from '@/lib/constants/music';
import { SCENE_SLIDES_BUCKET } from '@/lib/constants/show';
import { SOUNDBOARD_BUCKET } from '@/lib/constants/soundboard';
import { UPLOAD_ORPHAN_MIN_AGE_MS } from '@/lib/constants/upload-limits';
import { WORLD_MAPS_BUCKET } from '@/lib/constants/world';
import { prisma } from '@/lib/db';
import { createAdminClient } from '@/lib/supabase/admin';
import { BATTLE_MAPS_BUCKET } from '@/lib/supabase/battle-map-storage';
import { isMissingBucket } from '@/lib/supabase/buckets';
import { listEntries, type StorageBucket } from '@/lib/supabase/list-entries';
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

export type SweptBucket = keyof typeof OWNER_KIND;

export const SWEPT_BUCKETS = Object.keys(OWNER_KIND) as SweptBucket[];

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

/** Finds signed uploads that are old enough and that no row of the database mentions; removes them only with UPLOAD_SWEEP_DELETE=true, otherwise logs the list. Only folders of owners in this database are opened. */
export async function sweepOrphanUploads(
    bucket: SweptBucket,
    now = Date.now()
): Promise<{ orphans: number; deleted: number; failed: number }> {
    const storage = createAdminClient().storage.from(bucket);

    const owners = await knownOwners(
        OWNER_KIND[bucket],
        await ownerFolders(storage)
    );

    const stale: { path: string; name: string }[] = [];

    let failed = 0;

    for (const owner of owners) {
        try {
            for (const f of await listEntries(storage, owner))
                if (
                    UPLOAD_NAME.test(f.name) &&
                    now - lastChange(f) >= UPLOAD_ORPHAN_MIN_AGE_MS
                )
                    stale.push({ path: `${owner}/${f.name}`, name: f.name });
        } catch (error) {
            failed += 1;
            logger.warn('[uploads] list failed', { bucket, owner }, error);
        }
    }

    if (stale.length === 0) return { orphans: 0, deleted: 0, failed };

    const referenced = await referencedObjectNames(stale.map((f) => f.name));

    const orphans = stale
        .filter((f) => !referenced.has(f.name))
        .map((f) => f.path);

    const remove = deletionEnabled();

    for (let i = 0; i < orphans.length; i += REMOVE_CHUNK) {
        const paths = orphans.slice(i, i + REMOVE_CHUNK);

        if (remove) {
            const { error } = await storage.remove(paths);

            if (error) throw error;
        }

        logger.info(`[uploads] orphans ${remove ? 'removed' : 'found'}`, {
            bucket,
            paths,
        });
    }

    return {
        orphans: orphans.length,
        deleted: remove ? orphans.length : 0,
        failed,
    };
}
