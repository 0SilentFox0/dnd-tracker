import type { Spell } from '@prisma/client';

import '@/lib/server/systems/registry';
import { casterSpellDice } from '@/lib/utils/battle/spell/numbers/caster-dice';
import { spellTargetingFor } from '@/lib/utils/battle/spell/spell-targeting';
import { byName } from '@/lib/utils/common/format/text';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export type SpellRow = Spell;

export const hp = (p: BattleParticipant) => p.combatStats.currentHp;

export function pickSpell(
    actor: BattleParticipant,
    foes: BattleParticipant[],
    known: {
        spells: Map<string, SpellRow>;
        order: BattleParticipant[];
        rules: Ruleset;
    },
    payable: (spell: SpellRow) => boolean = () => true
): { spell: SpellRow; targets: BattleParticipant[] } | null {
    let best: {
        spell: SpellRow;
        targets: BattleParticipant[];
        score: number;
    } | null = null;

    // equal scores: the pick must not depend on the random ids of the rows
    const ordered = actor.spellcasting.knownSpells
        .flatMap((id) => known.spells.get(id) ?? [])
        .sort(byName);

    for (const spell of ordered) {
        const slot =
            actor.spellcasting.spellSlots[String(spell.level)] ??
            actor.spellcasting.spellSlots.universal;

        if (!slot || slot.current <= 0 || !payable(spell)) continue;

        const effects = (spell.spellEffects as Array<{ kind: string }>) ?? [];

        if (!effects.some((e) => e.kind === 'dealDamage')) continue;

        const targeting = spell.targeting as {
            kind: string;
            side?: string;
            maxTargets?: number;
        };

        const sorted = [...foes].sort((a, b) => hp(a) - hp(b));

        let targets: BattleParticipant[];

        if (targeting.kind === 'enemy')
            targets = sorted.slice(
                0,
                spellTargetingFor(known.order, actor.basicInfo.id, spell)
                    .maxTargets
            );
        else if (
            (targeting.kind === 'area' || targeting.kind === 'template') &&
            targeting.side === 'enemy'
        )
            targets = sorted.slice(0, targeting.maxTargets ?? 1);
        else if (targeting.kind === 'allEnemies') targets = sorted;
        else continue;

        const dice = casterSpellDice(
            actor,
            {
                dice: spell.dice,
                groupId: spell.groupId,
            },
            known.rules
        );

        const save =
            (spell.resolution as { kind: string }).kind === 'save' ? 0.75 : 1;

        if (process.argv.includes('--debug'))
            console.info(
                `   cand ${spell.name} dice ${dice.count}d${dice.sides} targets ${targets.length}`
            );

        const score =
            dice.count * ((dice.sides + 1) / 2) * targets.length * save;

        if (!best || score > best.score) best = { spell, targets, score };
    }

    return best;
}
