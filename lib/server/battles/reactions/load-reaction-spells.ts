import type { Spell } from '@prisma/client';

import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { reactionsOf } from '@/lib/utils/battle/actions/access';
import { toCastableSpell } from '@/lib/utils/battle/spell/to-castable';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';

export async function loadReactionSpells(
    participants: BattleParticipant[],
    rules: Ruleset,
    load: (ids: string[]) => Promise<Spell[]>
): Promise<Map<string, CastableSpell>> {
    const blocker = reactionsOf(rules).blocker;

    const ids = new Set<string>();

    for (const p of participants) {
        if (!isActive(p) || blocker(p) !== null) continue;

        for (const id of p.spellcasting.knownSpells ?? []) ids.add(id);

        for (const g of p.spellcasting.grants ?? []) ids.add(g.spellId);
    }

    if (ids.size === 0) return new Map();

    const rows = await load([...ids]);

    const spells = new Map<string, CastableSpell>();

    for (const row of rows) {
        const spell = toCastableSpell(row);

        const { definition } = spell;

        if (definition.cost === 'reaction' && definition.casting?.reactionOn)
            spells.set(spell.id, spell);
    }

    return spells;
}
