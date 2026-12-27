import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { CastResourceChoice } from '@/lib/utils/rules/systems/types';

export { priceOf } from './price';

/** The one way to build what a resource is asked to pay for */
export function castChoice(
    _rules: Pick<Ruleset, 'system'>,
    spell: Pick<CastableSpell, 'id' | 'level'>,
    slotKey?: string
): CastResourceChoice {
    return {
        level: spell.level,
        spellId: spell.id,
        ...(slotKey && { slotKey }),
    };
}
