import { type AbilityKey, isAbilityKey } from '@/lib/constants/abilities';
import { isSkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type { FeatData } from '@/systems/d20/types/choices';
import type { Picks } from '@/types/characters/picks';
import type { TextRef } from '@/types/text';

export function describeFeatPicks(
    feat: Pick<FeatData, 'choices'>,
    picks: Picks
): TextRef[] {
    return feat.choices.flatMap((choice) => {
        const list = picks[choice.id] ?? [];

        if (choice.kind === 'abilityScore') {
            const counts = new Map<AbilityKey, number>();

            for (const p of list)
                if (isAbilityKey(p.id))
                    counts.set(p.id, (counts.get(p.id) ?? 0) + 1);

            return [...counts].map(([ability, n]) => ({
                message: 'characterProfile.sheet.abilityPick',
                params: { n, ability },
            }));
        }

        if (choice.kind === 'skill' || choice.kind === 'expertise')
            return list.flatMap((p) =>
                isSkillKey(p.id)
                    ? [{ message: `gameTerms.dndSkills.${p.id}` }]
                    : []
            );

        if (choice.kind === 'option')
            return list
                .flatMap(
                    (p) =>
                        choice.options?.find((o) => o.id === p.id)?.name ?? []
                )
                .map((name) => ({ message: name }));

        return [];
    });
}
