import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const spellOf = (perTarget: boolean): CastableSpell => ({
    id: 'spray',
    name: 'Spray',
    level: 7,
    groupId: 'g',
    definition: {
        dice: 1,
        dieSides: 6,
        cost: 'action',
        targeting: { kind: 'area', side: 'enemy', maxTargets: 3 },
        resolution: { kind: 'save', ability: 'dexterity', onSuccess: 'half' },
        effects: [
            {
                kind: 'randomOf',
                ...(perTarget && { perTarget: true }),
                options: [
                    { kind: 'dealDamage', amount: { spellRoll: 100 }, damageType: 'fire' },
                    { kind: 'applyCondition', condition: 'blinded', duration: { rounds: 2 } },
                    { kind: 'dealDamage', amount: { spellRoll: 100 }, damageType: 'cold' },
                ],
            },
        ],
        raceModifiers: [],
    } as CastableSpell['definition'],
});

const foe = (id: string) =>
    makeParticipant({ id, side: ParticipantSide.ENEMY, hp: 40, maxHp: 40 });

const cast = (spell: CastableSpell, saveRoll: number, ...rolls: number[]) => {
    const c = makeParticipant({ id: 'c' });

    const caster: BattleParticipant = {
        ...c,
        spellcasting: {
            ...c.spellcasting,
            spellSlots: { '7': { max: 1, current: 1 } },
        },
    };

    const foes = ['a', 'b', 'd'].map(foe);

    const r = castSpell({
        rules: DEFAULT_RULES,
        caster,
        spell,
        targetIds: ['a', 'b', 'd'],
        allParticipants: [caster, ...foes],
        currentRound: 1,
        battleId: 'bt',
        diceRolls: [6],
        saveRolls: foes.map((f) => ({
            participantId: f.basicInfo.id,
            roll: saveRoll,
        })),
        rng: seq(...rolls),
        slotKey: '7',
        castLevel: 7,
    });

    return (r.allParticipantsUpdated as BattleParticipant[]).filter((p) =>
        ['a', 'b', 'd'].includes(p.basicInfo.id)
    );
};

const outcome = (p: BattleParticipant) =>
    p.battleData.activeEffects.some((e) => e.name === 'blinded' || e.effects.some((m) => m.type === 'blinded'))
        ? 'blinded'
        : 40 - p.combatStats.currentHp;

describe('randomOf perTarget in a spell', () => {
    it('picks a different option for each target after its own save', () => {
        const [a, b, d] = cast(spellOf(true), 1, 0.1, 0.5, 0.9);

        expect(outcome(a)).toBe(6);
        expect(outcome(b)).toBe('blinded');
        expect(outcome(d)).toBe(6);
    });

    it('a passed save halves the damage rays and skips the condition ray', () => {
        const [a, b] = cast(spellOf(true), 20, 0.1, 0.5, 0.9);

        expect(outcome(a)).toBe(3);
        expect(outcome(b)).toBe(0);
    });
});
