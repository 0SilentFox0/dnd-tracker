import { WORLD_MAPS_BUCKET } from '@/lib/constants/campaign/world';
import { USER_DICE_IMAGES_BUCKET } from '@/lib/constants/media/dice-style';
import { BATTLE_MUSIC_BUCKET } from '@/lib/constants/media/music';
import { SCENE_SLIDES_BUCKET } from '@/lib/constants/media/show';
import { SOUNDBOARD_BUCKET } from '@/lib/constants/media/soundboard';
import { USER_AVATARS_BUCKET } from '@/lib/constants/platform/profile';
import { referencedObjectNames } from '@/lib/server/uploads/object-references';
import { createAdminClient } from '@/lib/supabase/admin';
import { AVATARS_BUCKET } from '@/lib/supabase/storage/avatar-storage';
import { BATTLE_MAPS_BUCKET } from '@/lib/supabase/storage/battle-map-storage';
import { CAMPAIGN_COVERS_BUCKET } from '@/lib/supabase/storage/campaign-cover-storage';
import {
    listEntries,
    type StorageBucket,
} from '@/lib/supabase/storage/list-entries';
import { removeObjects } from '@/lib/supabase/storage/remove-objects';

export type StoragePlan = { bucket: string; paths: string[] }[];

// Owner-prefixed buckets only. Icon buckets are immutable and compendium-media is
// hash-addressed and shared between campaigns, so neither is ever touched.
const USER_BUCKETS = [
    USER_AVATARS_BUCKET,
    USER_DICE_IMAGES_BUCKET,
    SOUNDBOARD_BUCKET,
];

const CAMPAIGN_BUCKETS = [
    AVATARS_BUCKET,
    CAMPAIGN_COVERS_BUCKET,
    BATTLE_MAPS_BUCKET,
    BATTLE_MUSIC_BUCKET,
    SCENE_SLIDES_BUCKET,
    WORLD_MAPS_BUCKET,
];

async function listFiles(
    storage: StorageBucket,
    prefix: string
): Promise<string[]> {
    const files: string[] = [];

    for (const entry of await listEntries(storage, prefix)) {
        const path = `${prefix}/${entry.name}`;

        if (entry.id === null) files.push(...(await listFiles(storage, path)));
        else files.push(path);
    }

    return files;
}

async function listOwned(
    buckets: string[],
    owners: string[]
): Promise<StoragePlan> {
    const admin = createAdminClient();

    const plan: StoragePlan = [];

    for (const bucket of buckets) {
        const storage = admin.storage.from(bucket);

        const paths: string[] = [];

        for (const owner of owners)
            paths.push(...(await listFiles(storage, owner)));

        if (paths.length) plan.push({ bucket, paths });
    }

    return plan;
}

const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** To be called after the account's rows are gone: a campaign file that a remaining row still names (an imported or copied campaign) stays. Personal buckets are erased whole. */
export async function planUserStorage(
    userId: string,
    campaignIds: string[]
): Promise<StoragePlan> {
    const personal = await listOwned(USER_BUCKETS, [userId]);

    const campaign = await listOwned(CAMPAIGN_BUCKETS, campaignIds);

    if (campaign.length === 0) return personal;

    const kept = await referencedObjectNames(
        campaign.flatMap((c) => c.paths.map(nameOf))
    );

    return [
        ...personal,
        ...campaign.flatMap(({ bucket, paths }) => {
            const loose = paths.filter((p) => !kept.has(nameOf(p)));

            return loose.length ? [{ bucket, paths: loose }] : [];
        }),
    ];
}

const REMOVE_CHUNK = 100;

export async function removeStoragePlan(plan: StoragePlan): Promise<void> {
    const admin = createAdminClient();

    for (const { bucket, paths } of plan)
        for (let i = 0; i < paths.length; i += REMOVE_CHUNK) {
            const { error } = await removeObjects(
                admin.storage.from(bucket),
                paths.slice(i, i + REMOVE_CHUNK)
            );

            if (error) throw error;
        }
}
