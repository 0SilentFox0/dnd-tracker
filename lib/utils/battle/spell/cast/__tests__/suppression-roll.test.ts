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

const mage = (
    slots: number,
    marked = true,
    marks: number[] = [30]
): BattleParticipant => {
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
                      ...marks.map((value, i) =>
                          makeEffect(`mark${i}`, {
                              zone: { ownerId: 'orc', key: `k${i}` },
                              abilityEffects: [],
                              effects: [
                                  {
                                      type: 'magicSuppression',
                                      value,
                                      isPercentage: true,
                                      damageType: CHAOS,
                                  },
                              ],
                          })
                      ),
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

    it('tails for a level-0 cast, which pays no slot, weakens the spell', () => {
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

    it('is decided by the rng the cast is given: seeds that start below and above 0.5 land on heads and tails', () => {
        const seedWhere = (pick: (first: number) => boolean) => {
            for (let seed = 1; seed < 200; seed++)
                if (pick(mulberry32(seed)())) return seed;

            throw new Error('no seed');
        };

        const heads = cast(mage(2), mulberry32(seedWhere((x) => x < 0.5)));

        const tails = cast(mage(2), mulberry32(seedWhere((x) => x >= 0.5)));

        expect(heads.modes).toEqual(['weaker']);
        expect(tails.modes).toEqual(['slot']);
    });

    it('draws exactly one value from the given rng per suppressed cast and none otherwise', () => {
        const counted = (caster: BattleParticipant) => {
            let calls = 0;

            cast(caster, () => (calls++, 0.9));

            return calls;
        };

        expect(counted(mage(2, false))).toBe(0);
        expect(counted(mage(2))).toBe(1);
    });
});

describe('suppression weakens healing and periodic effects', () => {
    const custom = (
        effects: CastableSpell['definition']['effects'],
        targeting: CastableSpell['definition']['targeting'],
        groupId = CHAOS
    ) =>
        spellOf('eldritch-arrow', {
            groupId,
            definition: {
                ...spellOf('eldritch-arrow').definition,
                targeting,
                effects,
            },
        });

    const castOn = (
        caster: BattleParticipant,
        spell: CastableSpell,
        side: ParticipantSide,
        rng: () => number
    ) => {
        const target = {
            ...makeParticipant({ id: 'target', hp: 100, maxHp: 500, side }),
        };

        const r = castSpell({
            rules: DEFAULT_RULES,
            caster,
            spell,
            targetIds: ['target'],
            allParticipants: [caster, orc(), target],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [6, 6, 6, 6],
            rng,
        });

        expect(r.success, 'cast failed').toBe(true);

        const updated = r.allParticipantsUpdated.find(
            (p) => p.basicInfo.id === 'target'
        );

        if (!updated) throw new Error('target');

        return updated;
    };

    const healSpell = (groupId = CHAOS) =>
        custom(
            [{ kind: 'heal', amount: { spellRoll: 100 } }],
            { kind: 'ally', range: 60 },
            groupId
        );

    const healed = (
        caster: BattleParticipant,
        rng: () => number,
        groupId = CHAOS
    ) =>
        castOn(caster, healSpell(groupId), ParticipantSide.ENEMY, rng).combatStats
            .currentHp - 100;

    it('heads: the suppressed caster heals less (dice truncated, never below the cut)', () => {
        const free = healed(mage(2, false), TAILS);

        expect(free).toBeGreaterThan(0);
        expect(healed(mage(2), HEADS)).toBe(free - Math.trunc((free * 30) / 100));
    });

    it('tails burns a slot instead and the heal is full', () => {
        expect(healed(mage(2), TAILS)).toBe(healed(mage(2, false), TAILS));
    });

    it('a heal of another school or from an unmarked caster is untouched', () => {
        const free = healed(mage(2, false), HEADS);

        expect(healed(mage(2), HEADS, 'Світло')).toBe(free);
        expect(healed(mage(2, false), HEADS)).toBe(free);
    });

    it('several marks do not stack: the strongest one cuts', () => {
        const free = healed(mage(2, false), TAILS);

        expect(healed(mage(2, true, [10, 30]), HEADS)).toBe(
            free - Math.trunc((free * 30) / 100)
        );
    });

    const dotOn = (amount: number | string, caster: BattleParticipant) =>
        castOn(
            caster,
            custom(
                [
                    {
                        kind: 'dot',
                        damagePerRound: amount,
                        damageType: 'poison',
                        duration: { rounds: 3 },
                    },
                ],
                { kind: 'enemy', range: 60 }
            ),
            ParticipantSide.ALLY,
            HEADS
        ).battleData.activeEffects.find((e) => e.dotDamage)?.dotDamage;

    it('a damage-over-time tick is cut once, when applied', () => {
        expect(dotOn(10, mage(2, false))).toMatchObject({ damagePerRound: 10 });
        expect(dotOn(10, mage(2))).toMatchObject({ damagePerRound: 7 });
        expect(dotOn(1, mage(2))).toMatchObject({ damagePerRound: 1 });
    });

    it('a rerolled dice tick keeps its dice and carries the cut percent', () => {
        expect(dotOn('1d8', mage(2))).toMatchObject({
            dice: '1d8',
            weakenPercent: 30,
        });
        expect(dotOn('1d8', mage(2, false))?.weakenPercent).toBeUndefined();
    });

    it('a heal-over-time tick is cut once, when applied', () => {
        const hot = (caster: BattleParticipant) =>
            castOn(
                caster,
                custom(
                    [
                        {
                            kind: 'hot',
                            healPerRound: 10,
                            duration: { rounds: 3 },
                        },
                    ],
                    { kind: 'ally', range: 60 }
                ),
                ParticipantSide.ENEMY,
                HEADS
            ).battleData.activeEffects.find((e) => e.hotHeal)?.hotHeal;

        expect(hot(mage(2, false))).toMatchObject({ healPerRound: 10 });
        expect(hot(mage(2))).toMatchObject({ healPerRound: 7 });
    });
});
