import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { findEffectMarker } from '@/lib/utils/battle/participant/state';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const nightmare: CastableSpell = {
    id: 'sp',
    name: 'Nightmare',
    level: 1,
    groupId: 'ill',
    definition: {
        dice: 2,
        cost: 'action',
        targeting: { kind: 'enemy' },
        resolution: { kind: 'save', ability: 'wisdom', onSuccess: 'none' },
        effects: [
            {
                kind: 'when',
                if: { type: 'hpAtMost', who: 'eventTarget', amount: 20 },
                then: [
                    {
                        kind: 'applyCondition',
                        condition: 'unconscious',
                        duration: { rounds: 3 },
                    },
                ],
                else: [
                    {
                        kind: 'dealDamage',
                        amount: { spellRoll: 100 },
                        damageType: 'psychic',
                    },
                ],
            },
        ],
        raceModifiers: [],
    },
};

const cast = (hp: number, saveRoll: number) => {
    const base = makeParticipant({ id: 'c' });

    const caster = {
        ...base,
        spellcasting: {
            ...base.spellcasting,
            spellSlots: { '1': { max: 2, current: 2 } },
        },
    };

    const target = makeParticipant({
        id: 'e',
        side: ParticipantSide.ENEMY,
        hp,
        maxHp: 100,
    });

    const r = castSpell({
        rules: DEFAULT_RULES,
        caster,
        spell: nightmare,
        targetIds: ['e'],
        allParticipants: [caster, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [3, 3],
        saveRolls: [{ participantId: 'e', roll: saveRoll }],
        rng: seq(0.5),
    });

    return r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'e')!;
};

describe('when inside a spell', () => {
    it('failed save at or below the threshold applies the then branch only', () => {
        const e = cast(18, 1);

        expect(findEffectMarker(e, 'unconscious')).toBeDefined();
        expect(e.combatStats.currentHp).toBe(18);
    });

    it('failed save above the threshold deals the spell roll and no condition', () => {
        const e = cast(40, 1);

        expect(findEffectMarker(e, 'unconscious')).toBeUndefined();
        expect(e.combatStats.currentHp).toBe(34);
    });

    it('a successful save with onSuccess none does nothing', () => {
        const e = cast(18, 20);

        expect(findEffectMarker(e, 'unconscious')).toBeUndefined();
        expect(e.combatStats.currentHp).toBe(18);
    });
});
