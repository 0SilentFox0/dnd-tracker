import { DAMAGE_ELEMENT_OPTIONS } from '@/lib/constants/battle/damage';
import { spellCardModel, type SpellCardSource } from '@/lib/utils/systems-kit/spells';
import { readSpellDefinition } from '@/lib/utils/systems-kit/spells';

export type SpellOutcome =
    | { kind: 'damage'; dice: string; type: string | null }
    | { kind: 'heal'; dice: string };

/** What the dice of a spell do; null when it rolls none */
export function spellOutcome(spell: SpellCardSource): SpellOutcome | null {
    const { damage: dice } = spellCardModel(spell);

    if (!dice) return null;

    const { effects } = readSpellDefinition(spell);

    const hit = effects.find((e) => e.kind === 'dealDamage');

    if (!hit && effects.some((e) => e.kind === 'heal' || e.kind === 'hot'))
        return { kind: 'heal', dice };

    const type = hit?.damageType;

    return {
        kind: 'damage',
        dice,
        type: DAMAGE_ELEMENT_OPTIONS.some((o) => o.value === type)
            ? (type ?? null)
            : null,
    };
}
