import { describe, expect, it } from 'vitest';

import { RACES } from '../races';

import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run-abilities';
import { AbilitySchema } from '@/lib/utils/abilities/schema';
import { armEffects } from '@/lib/utils/battle/turn/effects';
import { finishTurnEffects } from '@/lib/utils/battle/turn/end-turn-cleanup';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const elves = RACES.find((r) => r.key === 'dark-elves');

const sacrifice = (i: number) => elves?.levels[i];

const hero = (i: number, hp = 100) =>
    makeParticipant({
        id: 'hero',
        hp,
        maxHp: 100,
        abilities: (sacrifice(i)?.abilities ?? []).map((a) =>
            resolved(a, { id: sacrifice(i)?.key ?? 's' })
        ),
    });

const use = (ps: ReturnType<typeof hero>[], targetIds: string[], round = 1) =>
    runAbilities(
        ps,
        {
            type: 'bonusAction',
            actorId: 'hero',
            abilityKey: ps[0].battleData.resolvedAbilities[0].key,
            targetIds,
        },
        { rules: DEFAULT_RULES, round, rng: () => 0 }
    ).participants;

const turnStart = (p: ReturnType<typeof hero>) => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: armEffects(p.battleData.activeEffects),
    },
});

const turnEnd = (p: ReturnType<typeof hero>) =>
    finishTurnEffects(p).participant;

const bonus = (
    ps: ReturnType<typeof hero>[],
    kind: 'melee' | 'ranged' | 'magic'
) => collectModifiers(ps, 'hero', { damage: { kind } }).percent;

describe('dark elves Blood Sacrifice', () => {
    it('has three schema-valid levels and no leftover Bloodlust', () => {
        expect(elves?.levels).toHaveLength(3);

        for (const skill of [...(elves?.levels ?? []), elves?.ultimate])
            for (const a of skill?.abilities ?? []) {
                expect(AbilitySchema.safeParse(a).success, a.id).toBe(true);
                expect(a.id).not.toContain('bloodlust');
            }
    });

    it('is one bonus-action button per level, ally-or-self side, stackable, no cooldown and no HP gate', () => {
        for (let i = 0; i < 3; i += 1) {
            expect(sacrifice(i)?.abilities).toHaveLength(1);

            const a = sacrifice(i)?.abilities[0];

            expect(a?.id).toMatch(/^dark-elves-blood-sacrifice-/);
            expect(a?.targetSide).toBe('allyOrSelf');
            expect(a?.stackable).toBe(true);
            expect(a?.maxStacks).toBeUndefined();
            expect(a?.limits).toBeUndefined();
            expect(a?.condition).toEqual({
                type: 'not',
                condition: {
                    type: 'targetCreatureType',
                    types: ['undead', 'construct', 'elemental'],
                    who: 'eventTarget',
                },
            });
            expect(JSON.stringify(a)).not.toContain('killIfHpAtMost');
        }
    });

    it.each([
        [0, 10],
        [1, 20],
        [2, 30],
    ])(
        'level %i: the hero pays 10 percent of max HP and gains %i percent to every damage kind',
        (i, percent) => {
            const ps = use([hero(i)], ['hero']);

            expect(ps[0].combatStats.currentHp).toBe(90);

            for (const kind of ['melee', 'ranged', 'magic'] as const)
                expect(bonus(ps, kind)).toBe(percent);
        }
    );

    it('a chosen ally pays 10 percent of the ally max HP, the hero keeps his HP and still gains the bonus', () => {
        const mate = makeParticipant({ id: 'mate', hp: 50, maxHp: 50 });

        const ps = use([hero(2), mate], ['mate']);

        expect(ps[1].combatStats.currentHp).toBe(45);
        expect(ps[0].combatStats.currentHp).toBe(100);
        expect(bonus(ps, 'melee')).toBe(30);
    });

    it('a payer without blood does not fire the ability, a living one does', () => {
        const typed = (id: string, creatureType: string) => {
            const p = makeParticipant({ id, hp: 50, maxHp: 50 });

            return { ...p, abilities: { ...p.abilities, creatureType } };
        };

        for (const type of ['undead', 'construct', 'elemental']) {
            const ps = use([hero(0), typed('bone', type)], ['bone']);

            expect(ps[1].combatStats.currentHp, type).toBe(50);
            expect(bonus(ps, 'melee'), type).toBe(0);
        }

        const ps = use([hero(0), typed('knight', 'humanoid')], ['knight']);

        expect(ps[1].combatStats.currentHp).toBe(45);
        expect(bonus(ps, 'melee')).toBe(10);
    });

    it('every use is an independent stack of 3 rounds, summing to n times the bonus', () => {
        let ps = [hero(2)];

        for (let n = 1; n <= 3; n += 1) {
            ps = use(ps, ['hero'], n);

            expect(bonus(ps, 'magic')).toBe(30 * n);
            expect(bonus(ps, 'melee')).toBe(30 * n);
        }

        const stacks = ps[0].battleData.activeEffects;

        expect(stacks).toHaveLength(3);
        expect(new Set(stacks.map((e) => e.id)).size).toBe(3);
        expect(stacks.every((e) => e.duration === 3)).toBe(true);
        expect(ps[0].combatStats.currentHp).toBe(70);
    });

    it('each stack expires after its own 3 rounds', () => {
        const left = (p: ReturnType<typeof hero>) =>
            p.battleData.activeEffects.map((e) => e.duration).sort();

        let ps = use([hero(0)], ['hero'], 1);

        ps = [turnEnd(ps[0])];
        expect(left(ps[0])).toEqual([3]);

        ps = [turnStart(ps[0])];
        ps = use(ps, ['hero'], 2);
        ps = [turnEnd(ps[0])];
        expect(left(ps[0])).toEqual([2, 3]);
        expect(bonus(ps, 'melee')).toBe(20);

        ps = [turnEnd(turnStart(ps[0]))];
        expect(left(ps[0])).toEqual([1, 2]);

        ps = [turnEnd(turnStart(ps[0]))];
        expect(left(ps[0])).toEqual([1]);
        expect(bonus(ps, 'melee')).toBe(10);

        ps = [turnEnd(turnStart(ps[0]))];
        expect(left(ps[0])).toEqual([]);
        expect(bonus(ps, 'melee')).toBe(0);
    });

    it('the stack bonus at expert reaches +90 percent after three uses', () => {
        let ps = [hero(2)];

        for (let n = 1; n <= 3; n += 1) ps = use(ps, ['hero'], n);

        expect(bonus(ps, 'melee')).toBe(90);
    });

    it('the racial fighting style no longer penalises spells', () => {
        const style = elves?.passive.trait.find(
            (a) => a.id === 'dark-elves-fighting-style'
        );

        const ps = [
            makeParticipant({
                id: 'hero',
                abilities: style ? [resolved(style)] : [],
            }),
        ];

        expect(bonus(ps, 'magic')).toBe(0);
        expect(bonus(ps, 'melee')).toBe(15);
    });
});
