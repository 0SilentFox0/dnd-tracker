import { describe, expect, it } from 'vitest';

import {
    bonus,
    runYards,
    skillTarget,
    value,
    walkYards,
    woundsBreakdown,
    woundsMax,
} from '../derive';
import { foldCharacteristics, heroWounds } from '../fold';
import type { Characteristics } from '../keys';
import { CharacteristicsSchema } from '../schema';

import type { MutationEffect } from '@/systems/wfrpcorruption/rules/types';

const make = (patch: Record<string, unknown> = {}): Characteristics =>
    CharacteristicsSchema.parse(patch);

describe('derive', () => {
    it('value and bonus', () => {
        const c = make({ base: { ws: 35 }, advances: { ws: 7 } });

        expect(value(c, 'ws')).toBe(42);
        expect(bonus(c, 'ws')).toBe(4);
    });

    it('woundsMax', () => {
        const c = make({ base: { s: 40, t: 35, wp: 30 } });

        expect(woundsMax(c)).toBe(13);
        expect(woundsMax({ ...c, extraWounds: 1 })).toBe(16);
    });

    it('woundsBreakdown is one line', () => {
        const lines = woundsBreakdown(
            make({ base: { s: 40, t: 35, wp: 30 }, extraWounds: 1 })
        );

        expect(lines).toEqual([
            {
                label: 'characterProfile.sheet.lines.wounds',
                params: { sb: 4, tb: 3, wpb: 3, extra: 3 },
            },
        ]);
    });

    it('woundsBreakdown adds a mutation line when maxWounds is modified', () => {
        const corruption = {
            points: 7,
            mutations: [
                {
                    id: 'm',
                    at: 'x',
                    kind: 'physical' as const,
                    roll: 1,
                    text: 't',
                    effects: [{ type: 'maxWounds' as const, amount: -2 }],
                },
            ],
        };

        const { breakdown: lines } = heroWounds(
            make({ base: { s: 40, t: 35, wp: 30 }, corruption })
        );

        expect(lines).toHaveLength(2);
        expect(lines[1]).toEqual({
            label: 'characterProfile.sheet.lines.woundsMutation',
            params: { amount: -2 },
        });
    });

    it('walk and run yards', () => {
        const c = make({ move: 5 });

        expect(walkYards(c)).toBe(10);
        expect(runYards(c)).toBe(20);
    });
});

describe('skillTarget', () => {
    it('basic skill is trained', () => {
        expect(
            skillTarget(
                make({ base: { ag: 45 }, skillAdvances: { dodge: 10 } }),
                'dodge'
            )
        ).toMatchObject({
            target: 55,
            trained: true,
            advances: 10,
            characteristic: 'ag',
        });
    });

    it('advanced without advances is untrained', () => {
        expect(skillTarget(make(), 'channelling')).toMatchObject({
            target: 30,
            trained: false,
        });
    });

    it('melee specs', () => {
        expect(skillTarget(make(), 'melee', 'basic')).toMatchObject({
            trained: true,
            target: 30,
        });
        expect(skillTarget(make(), 'melee', 'flail')).toMatchObject({
            trained: false,
        });
        expect(skillTarget(make(), 'melee', 'axe')).toBeNull();
    });

    it('open specialisation', () => {
        expect(
            skillTarget(
                make({ skillAdvances: { 'lore:old-world': 5 } }),
                'lore',
                'old-world'
            )
        ).toMatchObject({ trained: true, target: 35 });
        expect(skillTarget(make(), 'lore')).toBeNull();
    });

    it('unknown skill', () => {
        expect(skillTarget(make(), 'nope')).toBeNull();
    });
});

describe('derive with corruption', () => {
    const withEffects = (
        patch: Record<string, unknown>,
        ...effects: MutationEffect[]
    ): Characteristics => foldCharacteristics(stored(patch, effects));

    const stored = (
        patch: Record<string, unknown>,
        effects: MutationEffect[]
    ): Characteristics => ({
        ...make(patch),
        corruption: {
            points: 0,
            mutations: [
                {
                    id: 'm',
                    at: '2026-01-01T00:00:00.000Z',
                    kind: 'physical',
                    roll: 1,
                    text: 'x',
                    effects,
                },
            ],
        },
    });

    it('value applies the modifier and floors at 1; bonus follows', () => {
        expect(
            value(
                withEffects(
                    {},
                    { type: 'characteristic', key: 'ws', amount: -10 }
                ),
                'ws'
            )
        ).toBe(20);
        expect(
            value(
                withEffects(
                    { base: { ws: 20 } },
                    { type: 'characteristic', key: 'ws', amount: -30 }
                ),
                'ws'
            )
        ).toBe(1);
        expect(
            bonus(
                withEffects(
                    {},
                    { type: 'characteristic', key: 'ws', amount: -10 }
                ),
                'ws'
            )
        ).toBe(2);
    });

    it('Move and yards', () => {
        const c = withEffects({ move: 2 }, { type: 'move', amount: -3 });

        expect(c.move).toBe(1);
        expect(walkYards(c)).toBe(2);
        expect(runYards(c)).toBe(4);
    });

    it('heroWounds adds maxWounds and floors at 1', () => {
        expect(heroWounds(make()).max).toBe(12);
        expect(
            heroWounds(stored({}, [{ type: 'maxWounds', amount: 2 }])).max
        ).toBe(14);
        expect(
            heroWounds(
                stored({ base: { s: 20, t: 20, wp: 20 } }, [
                    { type: 'maxWounds', amount: -10 },
                ])
            ).max
        ).toBe(1);
    });
});
