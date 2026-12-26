import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import {
    findParticipant,
    withSelf,
} from '@/lib/utils/abilities/engine/core/participants';
import type { AttackKind } from '@/lib/utils/abilities/schema';
import { castSpell } from '@/lib/utils/battle/spell';
import { casterSpellDice } from '@/lib/utils/battle/spell/numbers/caster-dice';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { pickOne, rollDiceList } from '@/lib/utils/common/dice';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export interface HitSpellInput {
    attacker: BattleParticipant;
    targetId: string;
    participants: BattleParticipant[];
    spells: ReadonlyMap<string, CastableSpell>;
    round: number;
    battleId: string;
    attackKind?: AttackKind;
    map?: BattleMapConfig | null;
    rng: () => number;
    rules: Ruleset;
}

export function castHitSpell(input: HitSpellInput): {
    participants: BattleParticipant[];
    messages: LogLine[];
    castId?: string;
} {
    const { attacker, targetId, participants, rng } = input;

    const ids = findFlags(
        withSelf(participants, attacker),
        attacker.basicInfo.id,
        'castSpellOnHit'
    )
        .filter((f) => !f.attackKind || f.attackKind === input.attackKind)
        .filter((f) => f.chance === undefined || rng() * 100 < f.chance)
        .flatMap((f) => f.spellIds);

    const spell =
        ids.length > 0 ? input.spells.get(pickOne(ids, rng)) : undefined;

    const target = findParticipant(participants, targetId);

    if (!spell || !target) return { participants, messages: [] };

    const dice = casterSpellDice(
        attacker,
        {
            dice: spell.definition.dice,
            groupId: spell.groupId,
        },
        input.rules
    );

    const diceRolls =
        dice.count > 0 ? rollDiceList(`${dice.count}d${dice.sides}`, rng) : [];

    const result = castSpell({
        caster: attacker,
        spell,
        targetIds: [targetId],
        allParticipants: participants,
        currentRound: input.round,
        battleId: input.battleId,
        diceRolls,
        rng,
        rules: input.rules,
        isDMCast: true,
        map: input.map,
    });

    return {
        participants: result.allParticipantsUpdated,
        castId: result.castId,
        messages: [
            `🌑 ${attacker.basicInfo.name}: ${spell.name} → ${target.basicInfo.name}`,
            ...result.messages,
        ],
    };
}
