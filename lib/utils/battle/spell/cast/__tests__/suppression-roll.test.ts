import { describe, expect, it } from 'vitest';

import { SPELLS } from '@/data/library/spells';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { mulberry32 } from '@/lib/utils/common/rng';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const CHAOS = 'Хаос';

const HEADS = () => 0.1;

const TAILS = () => 0.9;

const spellOf = (key: string, over: Partial<CastableSpell> = {}) => {
    const s = SPELLS.find((x) => x.key === key);

    if (!s) throw new Error(key);

    return {
        id: key,
        name: s.name,
        level: s.level,
        groupId: s.school,
        definition: { ...s.definition, raceModifiers: [] },
        ...over,
    } as CastableSpell;
};

const orc = () => makeParticipant({ id: 'orc' });

const mage = (slots: number, marked = true): BattleParticipant => {
    const p = makeParticipant({ id: 'mage', side: ParticipantSide.ENEMY });

    return {
        ...p,
        spellcasting: {
            ...p.spellcasting,
            spellSlots: { '1': { current: slots, max: 3 } },
        },
        battleData: {
            ...p.battleData,
            activeEffects: marked
                ? [
                      makeEffect('mark', {
                          zone: { ownerId: 'orc', key: 'k' },
                          abilityEffects: [],
                          effects: [
                              {
                                  type: 'magicSuppression',
                                  value: 30,
                                  isPercentage: true,
                                  damageType: CHAOS,
                              },
                          ],
                      }),
                  ]
                : [],
        },
    };
};

function cast(
    caster: BattleParticipant,
    rng: () => number,
    over: { spell?: CastableSpell; isDMCast?: boolean } = {}
) {
    const target = makeParticipant({ id: 'target', hp: 500, maxHp: 500 });

    const r = castSpell({
        rules: DEFAULT_RULES,
        caster,
        spell: over.spell ?? spellOf('eldritch-arrow'),
        targetIds: ['target'],
        allParticipants: [caster, orc(), target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [6, 6, 6, 6],
        rng,
        isDMCast: over.isDMCast,
    });

    expect(r.success, 'cast failed').toBe(true);

    const after = (id: string) =>
        r.allParticipantsUpdated.find((p) => p.basicInfo.id === id);

    return {
        damage: 500 - (after('target')?.combatStats.currentHp ?? 500),
        slots: after('mage')?.spellcasting.spellSlots['1']?.current ?? 0,
        modes: r.messages.flatMap((m) =>
            typeof m === 'object' &&
            m.message === 'battleLog.spell.suppressed'
                ? [m.params?.mode]
                : []
        ),
    };
}

describe('suppression coin', () => {
    const free = cast(mage(2, false), TAILS);

    it('heads: the spell is weakened and one slot is spent', () => {
        const r = cast(mage(2), HEADS);

        expect(r.damage).toBeLessThan(free.damage);
        expect(r.slots).toBe(1);
        expect(r.modes).toEqual(['weaker']);
    });

    it('tails: one additional slot of the same level burns and the spell is not weakened', () => {
        const r = cast(mage(2), TAILS);

        expect(r.damage).toBe(free.damage);
        expect(r.slots).toBe(0);
        expect(r.modes).toEqual(['slot']);
    });

    it('tails with no spare slot weakens the spell and never blocks the cast', () => {
        const r = cast(mage(1), TAILS);

        expect(r.damage).toBeLessThan(free.damage);
        expect(r.slots).toBe(0);
        expect(r.modes).toEqual(['weaker']);
    });

    it('tails for a caster that pays no slot (limits, level 0) weakens the spell', () => {
        const spell = spellOf('eldritch-arrow', {
            level: 0,
            definition: {
                ...spellOf('eldritch-arrow').definition,
                casting: { limits: { cooldownRounds: 2 } },
            },
        });

        const base = cast(mage(2, false), TAILS, { spell });

        const r = cast(mage(2), TAILS, { spell });

        expect(r.damage).toBeLessThan(base.damage);
        expect(r.slots).toBe(2);
        expect(r.modes).toEqual(['weaker']);
    });

    it('tails for a caster with no slot resource at all (no-slot race) weakens a level-0 spell', () => {
        const spell = spellOf('eldritch-arrow', { level: 0 });

        const noSlots = (marked: boolean): BattleParticipant => {
            const p = mage(0, marked);

            return { ...p, spellcasting: { ...p.spellcasting, spellSlots: {} } };
        };

        const base = cast(noSlots(false), TAILS, { spell });

        const r = cast(noSlots(true), TAILS, { spell });

        expect(r.damage).toBeLessThan(base.damage);
        expect(r.slots).toBe(0);
        expect(r.modes).toEqual(['weaker']);
    });

    it('tails on a cast that has no slot resource (DM cast) weakens the spell', () => {
        const r = cast(mage(2), TAILS, { isDMCast: true });

        expect(r.slots).toBe(2);
        expect(r.modes).toEqual(['weaker']);
    });

    it('a spell of another school or an unsuppressed caster rolls nothing', () => {
        expect(
            cast(mage(2), TAILS, { spell: spellOf('weakness') }).modes
        ).toEqual([]);
        expect(free.modes).toEqual([]);
    });

    it('is decided by the battle rng alone: the same seed gives the same outcome', () => {
        const run = (seed: number) => {
            const r = cast(mage(2), mulberry32(seed));

            return [r.damage, r.slots, r.modes];
        };

        for (const seed of [1, 2, 3, 4, 5])
            expect(run(seed)).toEqual(run(seed));
    });
});
