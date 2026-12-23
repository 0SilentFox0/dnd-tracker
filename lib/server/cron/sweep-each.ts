import { logger } from '@/lib/utils/common/logger';

/** Sweeps owners one by one; a failing owner is logged and counted, the rest go on. */
export async function sweepEach(
    ownerIds: Iterable<string>,
    sweep: (ownerId: string) => Promise<{ deleted: number }>,
    label: string
): Promise<{ deleted: number; failed: number }> {
    const total = { deleted: 0, failed: 0 };

    for (const ownerId of ownerIds) {
        try {
            total.deleted += (await sweep(ownerId)).deleted;
        } catch (err) {
            total.failed += 1;
            logger.warn(`${label} sweep failed`, { ownerId }, err);
        }
    }

    return total;
}
