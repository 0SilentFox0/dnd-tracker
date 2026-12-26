import { getCachedClasses } from '@/lib/server/systems/kit';
import { classesEnabled } from '@/lib/server/systems/kit';
import type { SystemDrafts } from '@/lib/server/systems/types';
import { classChoiceDefs } from '@/systems/d20/rules/choices/sources/class-choices';
import { pickedKit } from '@/systems/d20/rules/choices/sources/kit';
import { choicesStateOf } from '@/systems/d20/rules/choices/state';
import { classesById } from '@/systems/d20/rules/classes/lookup';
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

export const kitArtifacts: NonNullable<SystemDrafts['kitArtifacts']> = async (
    campaignId
) =>
    (await getCachedClasses(campaignId))
        .map(toGameClassData)
        .flatMap((cls) =>
            [null, ...cls.subclasses].flatMap((sub) =>
                classChoiceDefs(cls, sub)
            )
        )
        .flatMap((choice) => choice.options ?? [])
        .flatMap((option) => option.kit?.items ?? [])
        .map((item) => item.artifact);
