import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const spell: CastableSpell = {
    id: 'sp',
    name: 'Ray',
    level: 0,
    groupId: 'g',
    definition: {
        dice: 2,
        cost: 'action',
        targeting: { kind: 'enemy', range: 60 },
        resolution: { kind: 'attack' },
        effects: [
            { kind: 'dealDamage', amount: { spellRoll: 100 }, damageType: 'fire' },
        ],
        raceModifiers: [],
    },
};

const peerless = resolved({
    id: 'peerless',
    trigger: { event: 'passive' },
    limits: { perTurn: 1 },
    effects: [
        { kind: 'rollModifier', roll: 'attack', mode: 'missToHit', maxMiss: 4 },
    ],
} as never);

const cast = (roll: number, abilities: ReturnType<typeof resolved>[]) => {
    const base = makeParticipant({ id: 'c', abilities });

    const caster = {
        ...base,
        spellcasting: { ...base.spellcasting, spellAttackBonus: 5 },
    };

    const e = makeParticipant({ id: 'e1', side: ParticipantSide.ENEMY, hp: 200, maxHp: 200 });

    const enemy = { ...e, combatStats: { ...e.combatStats, armorClass: 15 } };

    return castSpell({
        caster,
        spell,
        targetIds: ['e1'],
        allParticipants: [caster, enemy],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [3, 3],
        dice: { count: 2, sides: 6 },
        attackRolls: [{ participantId: 'e1', roll }],
        rng: seq(0.5),
        rules: DEFAULT_RULES,
    });
};

describe('spell attack roll modifiers', () => {
    it('Peerless Aim flips a near miss and spends the use', () => {
        const r = cast(6, [peerless]);

        const c = r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'c');

        expect(c?.battleData.abilityUsage?.[peerless.key]?.turn).toBe(1);

        const e = r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'e1');

        expect(e?.combatStats.currentHp).toBeLessThan(200);
    });

    it('without the modifier the same roll misses', () => {
        const r = cast(6, []);

        const e = r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'e1');

        expect(e?.combatStats.currentHp).toBe(200);
    });
});
