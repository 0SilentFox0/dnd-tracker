import { logger } from '@/lib/utils/common/logger';

/** Sweeps owners one by one; a failing owner is logged and counted, the rest go on. */
export async function sweepEach(
    ownerIds: Iterable<string>,
    sweep: (
        ownerId: string,
        options: { signal?: AbortSignal }
    ) => Promise<{ deleted: number }>,
    label: string,
    signal?: AbortSignal
): Promise<{ deleted: number; failed: number }> {
    const total = { deleted: 0, failed: 0 };

    for (const ownerId of ownerIds) {
        signal?.throwIfAborted();

        try {
            total.deleted += (await sweep(ownerId, { signal })).deleted;
        } catch (err) {
            total.failed += 1;
            logger.warn(`${label} sweep failed`, { ownerId }, err);
        }
    }

    return total;
}
