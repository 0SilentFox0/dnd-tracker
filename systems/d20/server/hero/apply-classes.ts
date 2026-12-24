import 'server-only';
import { getCachedClasses } from '@/lib/cache/reference-data';
import { API_ERRORS } from '@/lib/constants/api-errors';
import type { HeroDb } from '@/lib/server/systems/types';
import { classesEnabled } from '@/lib/utils/rules/classes-enabled';
import {
    type ClassApplicationInput,
    type ClassesApplyResult,
    deriveClassApplication,
} from '@/systems/d20/rules/classes/application';
import { classesById } from '@/systems/d20/rules/classes/lookup';
import { toGameClassData } from '@/systems/d20/rules/classes/row';
import type { GameClassData } from '@/types/classes';

export {
    type ClassesApplied,
    type ClassesApplyResult,
    validateClassEntries,
} from '@/systems/d20/rules/classes/application';

interface ApplyClassesInput extends ClassApplicationInput {
    campaignId: string;
    preloaded?: Record<string, GameClassData>;
    /** Client of the open transaction: the cached library would take a second connection */
    db?: Pick<HeroDb, 'gameClass'>;
}

export async function applyClasses({
    campaignId,
    preloaded,
    db,
    ...input
}: ApplyClassesInput): Promise<ClassesApplyResult> {
    if (input.entries.length === 0) return { ok: true, data: null };

    if (!classesEnabled(input.rules))
        return { ok: false, status: 422, error: API_ERRORS.CLASSES_DISABLED };

    const load = () =>
        db
            ? db.gameClass.findMany({
                  where: {
                      campaignId,
                      id: { in: input.entries.map((e) => e.classId) },
                  },
              })
            : getCachedClasses(campaignId);

    const byId = preloaded ?? classesById((await load()).map(toGameClassData));

    return deriveClassApplication(input, byId);
}
