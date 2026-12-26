import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/server/content/errors';
import { TemplateLeakError } from '@/lib/server/templates/bundle';
import {
    assertNoLeak,
    findForeignContentIds,
} from '@/lib/server/templates/import/assert-no-leak';
import { collectKeysAndStrings } from '@/lib/server/templates/import/remap-ids';
import type { SyncDb } from '@/lib/server/templates/sync/context';
import { indexOf } from '@/lib/server/templates/sync/index';
import type { SyncContext } from '@/lib/server/templates/sync/types';

export async function assertWritable(
    db: SyncDb,
    ctx: SyncContext,
    written: unknown[],
    sourceIds: Set<string>,
    newIds: Set<string>
) {
    try {
        assertNoLeak(written, sourceIds);
    } catch (error) {
        if (error instanceof TemplateLeakError)
            throw new ContentError(API_ERRORS.SOURCE_LEAK, 422);

        throw error;
    }

    const own = new Set([...indexOf(ctx).localById.keys(), ...newIds]);

    const foreign = await findForeignContentIds(
        db,
        collectKeysAndStrings(written),
        own
    );

    if (foreign.length > 0)
        throw new ContentError(API_ERRORS.SOURCE_FOREIGN_IDS, 422);
}
