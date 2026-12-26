import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { withCourage } from '@/lib/test/courage';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import {
    collectModifiers,
    statWithModifiers,
} from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { formulaContext } from '@/lib/utils/abilities/engine/core/formula/flat';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { scaleValue } from '@/lib/utils/abilities/engine/core/scales/reading';
import {
    countMarks,
    markKey,
} from '@/lib/utils/abilities/engine/effects/marks';
import { castSpell } from '@/lib/utils/battle/spell';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { spellDice } from '@/lib/utils/spells/model/dice';
import {
    HEROES,
    packAbilities,
    packSpell,
} from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';
import type { BattleParticipant } from '@/types/battle';

const LEVELS = ['basic', 'advanced', 'expert'].map(
    (level) => `warcries-${level}`
);

/** Skills of the branch that grant a cry: everything but its three levels. */
const cries = HEROES.rows('skills').filter(
    (s) => s.mainSkillId === 'warcries' && !LEVELS.includes(s.slug)
);

const hero = (power: 0 | 1 | 2 | 3, level = 6): BattleParticipant =>
    makeParticipant({
        id: 'hero',
        level,
        abilities:
            power === 0
                ? []
                : [
                      resolved(packAbilities('skills', LEVELS[power - 1])[0], {
                          id: LEVELS[power - 1],
                      }),
                  ],
    });

const ally = (id: string) => withCourage(makeParticipant({ id }), 0);

const foe = (id = 'foe', hp = 200) =>
    makeParticipant({ id, side: ParticipantSide.ENEMY, hp, maxHp: hp });

function cast(
    key: string,
    caster: BattleParticipant,
    targetIds: string[],
    others: BattleParticipant[],
    over: { saveRoll?: number } = {}
) {
    const r = castSpell({
        rules: DEFAULT_RULES,
        caster,
        spell: packSpell(key),
        targetIds,
        allParticipants: [caster, ...others],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [4, 4, 4, 4],
        saveRolls: over.saveRoll
            ? targetIds.map((participantId) => ({
                  participantId,
                  roll: over.saveRoll as number,
              }))
            : undefined,
        rng: () => 0.5,
    });

    expect(r.success).toBe(true);

    return r.allParticipantsUpdated;
}

const by = (ps: BattleParticipant[], id: string) => {
    const p = ps.find((x) => x.basicInfo.id === id);

    if (!p) throw new Error(id);

    return p;
};

const rageRounds = (ps: BattleParticipant[], n: number) =>
    by(ps, 'hero').battleData.activeEffects.find(
        (e) => e.abilityKey === markKey(`rage-${n}`)
    )?.duration;

const turnStartAction = (ps: BattleParticipant[], id: string) =>
    by(
        runAbilities(
            ps,
            { type: 'turnStart', actorId: id },
            {
                rules: DEFAULT_RULES,
                round: 2,
                rng: () => 0,
            }
        ).participants,
        id
    ).battleData.forcedAction?.action;

describe('warcries branch', () => {
    it('has no school and six granted warcries in a 3/2/1 grid', () => {
        expect(
            HEROES.bySlug('main-skills', 'warcries').spellGroupId
        ).toBeUndefined();

        const { skills } = HEROES.bySlug('skillTrees', 'orcs') as unknown as {
            skills: {
                mainSkills: {
                    id: string;
                    levels: { basic: Record<string, { id: string }[]> };
                }[];
            };
        };

        const basic = skills.mainSkills.find(({ id }) => id === 'warcries')
            ?.levels.basic;

        const grid = [basic?.circle3, basic?.circle2, basic?.circle1];

        expect(grid.map((circle) => circle?.length)).toEqual([3, 2, 1]);
        expect(
            grid.flatMap((circle) => circle?.map(({ id }) => id) ?? []).sort()
        ).toEqual(cries.map(({ slug }) => slug).sort());

        for (const { grantedSpellId } of cries)
            expect(packSpell(String(grantedSpellId)).level).toBe(0);
    });

    it('is open to orcs', () => {
        expect(HEROES.bySlug('races', 'orcs').availableSkills).toContain(
            'warcries'
        );
    });

    it('warcry_power follows the highest learned branch level, allies_on_field the live side', () => {
        for (const power of [0, 1, 2, 3] as const)
            expect(formulaContext(hero(power)).warcry_power).toBe(power);

        const dead = ally('dead');

        dead.combatStats = { ...dead.combatStats, status: 'dead' };

        const ps = [hero(1), ally('a'), ally('b'), dead, foe()];

        expect(formulaContext(ps[0], ps).allies_on_field).toBe(2);
        expect(formulaContext(ps[0]).allies_on_field).toBe(0);
    });
});

describe('warcry spells', () => {
    it('Call of Blood puts Rage I on the hero for 4 / 5 / 6 rounds', () => {
        for (const power of [1, 2, 3] as const) {
            const ps = cast('call-of-blood', hero(power), ['hero'], []);

            expect(countMarks(by(ps, 'hero'), 'rage-1', 'hero')).toBe(1);
            expect(countMarks(by(ps, 'hero'), 'rage-2', 'hero')).toBe(0);
            expect(rageRounds(ps, 1)).toBe(power + 3);
        }
    });

    it('Rallying Cry gives every ally +10 / +13 / +16 % damage and morale, to the caster as Rage I', () => {
        for (const [power, percent, morale] of [
            [1, 10, 1],
            [2, 13, 1],
            [3, 16, 2],
        ] as const) {
            const ps = cast(
                'rallying-cry',
                hero(power),
                ['a', 'b'],
                [ally('a'), ally('b'), foe()]
            );

            for (const id of ['a', 'b']) {
                expect(
                    collectModifiers(ps, id, { damage: { kind: 'melee' } })
                        .percent
                ).toBe(percent);
                expect(scaleValue(by(ps, id), 'courage', ps).value).toBe(
                    morale
                );
            }

            expect(countMarks(by(ps, 'hero'), 'rage-1', 'hero')).toBe(1);
        }
    });

    it('Battlecry raises attack by 1 + power and speed by 5 ft (10 at level 3), Rage I-III', () => {
        for (const [power, attack, speed] of [
            [1, 2, 5],
            [2, 3, 5],
            [3, 4, 10],
        ] as const) {
            const ps = cast(
                'battlecry',
                hero(power),
                ['a'],
                [ally('a'), foe()]
            );

            expect(statWithModifiers(ps, 'a', 'attackBonus', 0)).toBe(attack);
            expect(statWithModifiers(ps, 'a', 'speed', 0)).toBe(speed);

            for (const n of [1, 2, 3])
                expect(countMarks(by(ps, 'hero'), `rage-${n}`, 'hero')).toBe(1);
        }
    });

    it('Fear My Roar: a failed Wisdom save sends the enemy fleeing and costs initiative, a saved one does nothing to it (the hero still gains Rage II)', () => {
        const failed = cast('fear-my-roar', hero(2), ['foe'], [foe()], {
            saveRoll: 1,
        });

        expect(turnStartAction(failed, 'foe')).toBe('flee');
        expect(statWithModifiers(failed, 'foe', 'initiative', 0)).toBe(-4);
        expect(countMarks(by(failed, 'hero'), 'rage-2', 'hero')).toBe(1);

        const saved = cast('fear-my-roar', hero(2), ['foe'], [foe()], {
            saveRoll: 30,
        });

        expect(turnStartAction(saved, 'foe')).toBeUndefined();
        expect(statWithModifiers(saved, 'foe', 'initiative', 0)).toBe(0);
        expect(countMarks(by(saved, 'hero'), 'rage-2', 'hero')).toBe(1);
    });

    it('Word of the Chief rolls 1 die + 1 per 3 hero levels, as its text says', () => {
        const dice = (level: number) =>
            spellDice({ kind: 'hero', level }, { dice: 1 }, () => null).count;

        expect([1, 3, 6, 9].map(dice)).toEqual([1, 2, 3, 4]);
    });

    it('Word of the Chief hurts the ally, grants an extra attack and initiative', () => {
        const ps = cast(
            'word-of-the-chief',
            hero(3),
            ['a'],
            [ally('a'), foe()]
        );

        const a = by(ps, 'a');

        expect(a.combatStats.currentHp).toBeLessThan(20);
        expect(a.battleData.pendingExtraActions).toBe(1);
        expect(statWithModifiers(ps, 'a', 'initiative', 0)).toBe(6);
        expect(countMarks(by(ps, 'hero'), 'rage-2', 'hero')).toBe(1);
    });

    it('Horde’s Anger deals (1 + power) damage per ally on the field', () => {
        const others = [ally('a'), ally('b'), ally('c'), foe('foe', 500)];

        for (const power of [1, 2, 3] as const) {
            const ps = cast('hordes-anger', hero(power), ['foe'], others);

            expect(by(ps, 'foe').combatStats.currentHp).toBe(
                500 - 3 * (1 + power)
            );
        }

        const more = cast(
            'hordes-anger',
            hero(1),
            ['foe'],
            [...others, ally('d'), ally('e')]
        );

        expect(by(more, 'foe').combatStats.currentHp).toBe(500 - 5 * 2);
    });
});

describe('level-0 spells are warcries only', () => {
    it('every level-0 spell is granted by a Warcries skill', () => {
        const cantrips = HEROES.rows('spells')
            .filter((spell) => spell.level === 0)
            .map((spell) => spell.slug);

        expect(cantrips).toHaveLength(6);
        expect(cries.map((s) => s.grantedSpellId).sort()).toEqual(
            cantrips.sort()
        );
    });
});
