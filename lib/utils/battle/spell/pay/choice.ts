import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { CastResourceChoice } from '@/lib/utils/rules/systems/types';
import type { SpellMagic } from '@/lib/utils/spells/model/schema';

export { isFree, priceOf } from './price';

/** A spell as far as its price goes; with neither `casting` nor `definition` its weight is unknown */
export interface PricedSpell {
    id: string;
    level: number;
    casting?: object | null;
    definition?: { casting?: object | null };
}

/** The one way to build what a resource is asked to pay for */
export function castChoice(
    rules: Pick<Ruleset, 'system'>,
    spell: PricedSpell,
    slotKey?: string
): CastResourceChoice {
    const weighing = ruleSystemOf(rules).magic.spellWeight;

    const known = spell.definition !== undefined || spell.casting !== undefined;

    const casting = (spell.definition?.casting ?? spell.casting ?? undefined) as
        | { magic?: SpellMagic }
        | undefined;

    return {
        level: spell.level,
        spellId: spell.id,
        ...(slotKey && { slotKey }),
        ...(weighing &&
            known && {
                weight: weighing.of(
                    { level: spell.level, casting },
                    rules as Ruleset
                ),
            }),
    };
}
