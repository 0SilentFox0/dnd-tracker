import { FEEDBACK_BUCKET } from '@/lib/constants/platform/feedback';
import { DAY_MS } from '@/lib/constants/platform/time';
import { prisma } from '@/lib/db';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingBucket } from '@/lib/supabase/buckets';
import { listEntries } from '@/lib/supabase/storage/list-entries';
import { removeObjects } from '@/lib/supabase/storage/remove-objects';
import { logger } from '@/lib/utils/common/logger';

const CHUNK = 50;

const REMOVE_CHUNK = 100;

export async function sweepOrphanFeedbackImages(
    now = new Date(),
    signal?: AbortSignal
): Promise<{ deleted: number; failed: number }> {
    const bucket = createAdminClient().storage.from(FEEDBACK_BUCKET);

    let folders: Awaited<ReturnType<typeof listEntries>>;

    try {
        folders = await listEntries(bucket, '');
    } catch (error) {
        if (error instanceof Error && isMissingBucket(error))
            return { deleted: 0, failed: 0 };

        throw error;
    }

    let failed = 0;

    const cutoff = now.getTime() - DAY_MS;

    const stale: string[] = [];

    for (const folder of folders) {
        try {
            for (const file of await listEntries(bucket, folder.name)) {
                const created = file.created_at
                    ? Date.parse(file.created_at)
                    : NaN;

                if (created < cutoff) stale.push(`${folder.name}/${file.name}`);
            }
        } catch (error) {
            failed += 1;
            logger.warn('[feedback] folder list failed', {}, error);
        }
    }

    const orphans: string[] = [];

    for (let i = 0; i < stale.length; i += CHUNK) {
        const chunk = stale.slice(i, i + CHUNK);

        const used = await prisma.feedback.findMany({
            where: {
                OR: chunk.map((path) => ({
                    attachments: { array_contains: [path] },
                })),
            },
            select: { attachments: true },
        });

        const usedPaths = new Set(
            used.flatMap((row) =>
                Array.isArray(row.attachments) ? row.attachments : []
            )
        );

        orphans.push(...chunk.filter((path) => !usedPaths.has(path)));
    }

    for (let i = 0; i < orphans.length; i += REMOVE_CHUNK) {
        signal?.throwIfAborted();

        const { error } = await removeObjects(
            bucket,
            orphans.slice(i, i + REMOVE_CHUNK)
        );

        if (error) throw error;
    }

    return { deleted: orphans.length, failed };
}
