import { spellCardModel, type SpellCardSource } from '@/lib/utils/systems-kit/spells';
import { readSpellDefinition } from '@/lib/utils/systems-kit/spells';
import { D20_META } from '@/systems/d20/meta';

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
        type: D20_META.vocab.damageTypes.some((t) => t.id === type)
            ? (type ?? null)
            : null,
    };
}
