import 'server-only';
import { getCachedClasses } from '@/lib/cache/reference-data';
import { API_ERRORS } from '@/lib/constants/api-errors';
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
}

export async function applyClasses({
    campaignId,
    preloaded,
    ...input
}: ApplyClassesInput): Promise<ClassesApplyResult> {
    if (input.entries.length === 0) return { ok: true, data: null };

    if (!classesEnabled(input.rules))
        return { ok: false, status: 422, error: API_ERRORS.CLASSES_DISABLED };

    const byId =
        preloaded ??
        classesById((await getCachedClasses(campaignId)).map(toGameClassData));

    return deriveClassApplication(input, byId);
}
