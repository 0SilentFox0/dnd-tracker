import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { castSpell } from '@/lib/utils/battle/spell';
import { participantImmuneToSpell } from '@/lib/utils/battle/spell/spell-immunity';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const ward = (extra: Partial<StaticEffect> = {}) =>
    grantPassive(makeParticipant({ id: 't', side: ParticipantSide.ENEMY }), [
        { kind: 'flag', flag: 'spellImmunity', maxLevel: 5, ...extra } as StaticEffect,
    ]);

describe('spellImmunity maxLevel', () => {
    it('blocks spells of the limit level or lower only', () => {
        const t = ward();

        expect(participantImmuneToSpell(t, 'a', [t], undefined, undefined, 3)).toBe(true);
        expect(participantImmuneToSpell(t, 'a', [t], undefined, undefined, 5)).toBe(true);
        expect(participantImmuneToSpell(t, 'a', [t], undefined, undefined, 7)).toBe(false);
    });

    it('an unknown level is not blocked by a limited ward', () => {
        const t = ward();

        expect(participantImmuneToSpell(t, 'a', [t])).toBe(false);
    });

    it('without maxLevel it blocks every level as before', () => {
        const t = grantPassive(makeParticipant({ id: 't' }), [
            { kind: 'flag', flag: 'spellImmunity' },
        ]);

        expect(participantImmuneToSpell(t, 'a', [t], undefined, undefined, 9)).toBe(true);
    });
});

describe('spellImmunity upcastLevel', () => {
    const globe: CastableSpell = {
        id: 'globe',
        name: 'Globe',
        level: 6,
        groupId: null,
        definition: {
            dice: 0,
            cost: 'action',
            targeting: { kind: 'self' },
            resolution: { kind: 'auto' },
            effects: [
                {
                    kind: 'flag',
                    flag: 'spellImmunity',
                    maxLevel: 5,
                    upcastLevel: true,
                    duration: { rounds: 10 },
                },
            ],
            raceModifiers: [],
        },
    };

    const castAt = (slot: string) => {
        const c = makeParticipant({ id: 'c' });

        const caster: BattleParticipant = {
            ...c,
            spellcasting: {
                ...c.spellcasting,
                spellSlots: { '6': { max: 1, current: 1 }, '7': { max: 1, current: 1 } },
            },
        };

        const r = castSpell({
            rules: DEFAULT_RULES,
            caster,
            spell: globe,
            targetIds: ['c'],
            allParticipants: [caster],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [],
            rng: () => 0.5,
            slotKey: slot,
            castLevel: Number(slot),
        });

        return (r.allParticipantsUpdated as BattleParticipant[])[0];
    };

    it('raises the limit by one per slot level above the base', () => {
        const at6 = castAt('6');

        const at7 = castAt('7');

        const immune = (p: BattleParticipant, level: number) =>
            participantImmuneToSpell(p, 'x', [p], undefined, undefined, level);

        expect(immune(at6, 5)).toBe(true);
        expect(immune(at6, 6)).toBe(false);
        expect(immune(at7, 6)).toBe(true);
        expect(immune(at7, 7)).toBe(false);
    });
});

describe('spell outcome honours the ward level', () => {
    const bolt = (level: number): CastableSpell => ({
        id: `bolt${level}`,
        name: 'Bolt',
        level,
        groupId: null,
        definition: {
            dice: 0,
            cost: 'action',
            targeting: { kind: 'enemy' },
            resolution: { kind: 'auto' },
            effects: [{ kind: 'dealDamage', amount: 10, damageType: 'fire' }],
            raceModifiers: [],
        },
        });

    const hpAfter = (level: number) => {
        const c = makeParticipant({ id: 'c' });

        const caster: BattleParticipant = {
            ...c,
            spellcasting: {
                ...c.spellcasting,
                spellSlots: { [level]: { max: 1, current: 1 } },
            },
        };

        const foe = { ...ward(), combatStats: { ...ward().combatStats, currentHp: 40, maxHp: 40 } };

        const r = castSpell({
            rules: DEFAULT_RULES,
            caster,
            spell: bolt(level),
            targetIds: ['t'],
            allParticipants: [caster, foe],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [],
            rng: () => 0.5,
            slotKey: String(level),
            castLevel: level,
        });

        return (r.allParticipantsUpdated as BattleParticipant[]).find(
            (p) => p.basicInfo.id === 't'
        )?.combatStats.currentHp;
    };

    it('a level 3 spell is blocked, a level 7 spell lands', () => {
        expect(hpAfter(3)).toBe(40);
        expect(hpAfter(7)).toBe(30);
    });
});
