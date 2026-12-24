import { getCachedClasses } from '@/lib/server/systems/kit';
import type { SystemDrafts } from '@/lib/server/systems/types';
import { pickedKit } from '@/lib/utils/characters/choices/kit';
import { choicesStateOf } from '@/lib/utils/characters/choices/picks';
import { classesById } from '@/lib/utils/characters/classes';
import { classesEnabled } from '@/lib/utils/characters/classes/classes-enabled';
import { toGameClassData } from '@/lib/utils/characters/classes/row';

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
