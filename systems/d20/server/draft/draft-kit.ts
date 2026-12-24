import { getCachedClasses } from '@/lib/server/systems/kit';
import type { SystemDrafts } from '@/lib/server/systems/types';
import { pickedKit } from '@/systems/d20/rules/choices/kit';
import { choicesStateOf } from '@/lib/utils/characters/choices/picks';
import { classesById } from '@/systems/d20/rules/classes/lookup';
import { classesEnabled } from '@/lib/utils/rules/classes-enabled';
import { toGameClassData } from '@/systems/d20/rules/classes/row';

export const draftKit: NonNullable<SystemDrafts['kit']> = async ({
    campaignId,
    rules,
}) => {
    if (!classesEnabled(rules)) return () => null;

    const byId = classesById(
        (await getCachedClasses(campaignId)).map(toGameClassData)
    );

    return (draft) => pickedKit(choicesStateOf(draft).classes, byId);
};
