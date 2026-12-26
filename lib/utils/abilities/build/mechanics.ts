import { resolveAbilities } from './resolve';

import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';

/** The enabled mechanics of the campaign as abilities of a hero or a unit */
export function mechanicAbilities(
    rules: Pick<Ruleset, 'customMechanics'>,
    who: 'heroes' | 'units'
): ResolvedAbility[] {
    return rules.customMechanics.list
        .filter((m) => m.enabled && (m.appliesTo === 'all' || m.appliesTo === who))
        .flatMap((m) =>
            resolveAbilities({ type: 'mechanic', id: m.id, name: m.name }, [
                { ...m.ability, name: m.name },
            ])
        );
}
