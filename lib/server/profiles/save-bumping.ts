import { prisma } from '@/lib/db';
import {
    markContentDirty,
    runContentWriteContext,
} from '@/lib/server/content/write-context';

/** Any campaign can be a sync source, so a successful profile save bumps contentVersion inside the save transaction. */
export const saveBumpingVersion = <T>(
    campaignId: string,
    save: () => Promise<T | null>
): Promise<T | null> =>
    prisma.$transaction((tx) =>
        runContentWriteContext(campaignId, tx, async () => {
            const saved = await save();

            if (saved) markContentDirty();

            return saved;
        })
    );
