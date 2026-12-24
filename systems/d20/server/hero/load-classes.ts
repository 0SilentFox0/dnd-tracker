import 'server-only';
import { getCachedClasses } from '@/lib/cache/reference-data';
import type { ContextPreparer } from '@/lib/server/systems/types';
import type { CampaignSpellContext } from '@/lib/utils/battle/types/participant';
import { classesById } from '@/lib/utils/characters/classes';
import { classesEnabled } from '@/lib/utils/characters/classes/classes-enabled';
import { toGameClassData } from '@/lib/utils/characters/classes/row';
import type { GameClassData } from '@/types/classes';

export async function loadClassesById(
    campaignId: string,
    context?: CampaignSpellContext
): Promise<Record<string, GameClassData>> {
    if (context?.classesById) return context.classesById;

    return classesById(
        (await getCachedClasses(campaignId)).map(toGameClassData)
    );
}

/** One read of the class library for a whole party */
export const prepareClasses: ContextPreparer = async (campaignId, context) => {
    if (classesEnabled(context.rules))
        context.classesById = await loadClassesById(campaignId);
};
