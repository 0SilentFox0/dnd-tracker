import type { Spell } from '@prisma/client';

import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { reactionsOf } from '@/lib/utils/battle/actions/access';
import type { InterruptSpell } from '@/lib/utils/battle/counter/types';
import { toCastableSpell } from '@/lib/utils/battle/spell/to-castable';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type { Ruleset } from '@/lib/utils/rules';
import { readSpellDefinition } from '@/lib/utils/spells/model/read';
import type { BattleParticipant } from '@/types/battle';

export const knownSpellIds = (participants: BattleParticipant[]): string[] => [
    ...new Set(
        participants.flatMap(({ spellcasting }) => [
            ...(spellcasting.knownSpells ?? []),
            ...(spellcasting.grants ?? []).map((g) => g.spellId),
        ])
    ),
];

/** What the fighters who still have a reaction know */
export function reactorSpellIds(
    participants: BattleParticipant[],
    rules: Ruleset
): string[] {
    const { blocker } = reactionsOf(rules);

    return knownSpellIds(
        participants.filter((p) => isActive(p) && blocker(p, rules) === null)
    );
}

export function reactionSpellsIn(rows: Spell[]): Map<string, CastableSpell> {
    const spells = new Map<string, CastableSpell>();

    for (const row of rows) {
        const spell = toCastableSpell(row);

        const { definition } = spell;

        if (definition.cost === 'reaction' && definition.casting?.reactionOn)
            spells.set(spell.id, spell);
    }

    return spells;
}

const interrupts = ({ spellEffects }: Spell) =>
    Array.isArray(spellEffects) &&
    spellEffects.some((e) => isRecord(e) && e.kind === 'interruptCast');

export const interruptSpellsIn = (rows: Spell[]): InterruptSpell[] =>
    rows.filter(interrupts).map((row) => {
        const { targeting, casting } = readSpellDefinition(row);

        const reach = 'range' in targeting ? targeting.range : undefined;

        return {
            id: row.id,
            name: row.name,
            level: row.level,
            casting: casting ?? null,
            range: (typeof reach === 'number' && reach) || 60,
        };
    });
