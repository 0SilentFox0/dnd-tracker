import { resolveAbilities } from './resolve';

import { textRef } from '@/lib/i18n/translate/text-ref';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';

/** Name of the mechanic for its ability and source; an unnamed ready one is translated at render time */
function namesOf({ name, ready }: CustomMechanic) {
    if (name || !ready) return { name };

    return {
        name: ready,
        label: textRef(`rules.readyMechanics.${ready}.name`),
    };
}

/** The enabled mechanics of the campaign as abilities of a hero or a unit */
export function mechanicAbilities(
    rules: Pick<Ruleset, 'customMechanics'>,
    who: 'heroes' | 'units'
): ResolvedAbility[] {
    return rules.customMechanics.list
        .filter((m) => m.enabled && (m.appliesTo === 'all' || m.appliesTo === who))
        .flatMap((m) => {
            const names = namesOf(m);

            return resolveAbilities({ type: 'mechanic', id: m.id, ...names }, [
                { ...m.ability, ...names },
            ]);
        });
}
