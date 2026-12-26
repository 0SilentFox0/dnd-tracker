import 'server-only';
import { getCachedClasses } from '@/lib/server/systems/kit';
import { classesEnabled } from '@/lib/server/systems/kit';
import type { ContextPreparer } from '@/lib/server/systems/types';
import type { CampaignSpellContext } from '@/lib/utils/battle/kit';
import { d20ClassTable } from '@/systems/d20/rules/classes/entries';
import { classesById } from '@/systems/d20/rules/classes/lookup';
import { toGameClassData } from '@/systems/d20/rules/classes/row';
import { heroClassEntries } from '@/systems/d20/rules/hero/entries';
import type { GameClassData } from '@/systems/d20/types/classes';

export async function loadClassesById(
    campaignId: string,
    ids: string[],
    context?: CampaignSpellContext
): Promise<Record<string, GameClassData>> {
    if (context?.classesById) return d20ClassTable(context.classesById);

    if (ids.length === 0) return {};

    return classesById(
        (await getCachedClasses(campaignId, ids)).map(toGameClassData)
    );
}

/** One read of the classes of a whole party */
export const prepareClasses: ContextPreparer = async (
    campaignId,
    context,
    { characters }
) => {
    if (!classesEnabled(context.rules)) return;

    const ids = characters.flatMap((c) =>
        heroClassEntries(c, context.rules).map((e) => e.classId)
    );

    context.classesById = await loadClassesById(campaignId, [...new Set(ids)]);
};
