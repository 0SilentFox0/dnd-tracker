import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { EffectSchema } from '@/lib/utils/abilities/schema/effects/effects';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import {
    previewMechanic,
    previewOdds,
} from '@/lib/utils/rules/mechanics/mechanic-preview';
import { buildStarter } from '@/lib/utils/rules/scales/starters';
import { parseRules } from '@/lib/utils/rules/schema';

const rules = {
    ...parseRules({ system: { key: 'dnd5e' } }),
    scales: { list: [buildStarter('blank', () => 'S', new Set())] },
};

const mechanic: CustomMechanic = {
    id: 'm',
    name: 'M',
    enabled: true,
    appliesTo: 'all',
    ability: {
        id: 'm',
        name: 'M',
        trigger: { event: 'turnStart' },
        effects: [
            EffectSchema.parse({
                kind: 'check',
                scale: 'scale',
                dice: '1d10',
                bonus: { formula: 'scale_scale' },
                atLeast: 11,
                success: [{ kind: 'extraTurn' }],
            }),
        ],
    } as CustomMechanic['ability'],
};

const oddsAt = (value: number) =>
    previewOdds(mechanic, rules, 100, { id: 'scale', value }).extraTurn;

describe('preview of a mechanic at a scale value', () => {
    it('counts the odds and the bonus from the given value', () => {
        expect(oddsAt(0)).toBe(0);
        expect(oddsAt(10)).toBe(1);

        const line = (value: number) =>
            JSON.stringify(
                previewMechanic(mechanic, rules, 1, { id: 'scale', value })
                    .lines
            );

        expect(line(4)).toContain('"bonus":4');
        expect(line(7)).toContain('"bonus":7');
    });
});

describe('preview of a morale-like mechanic', () => {
    const morale: CustomMechanic = {
        ...mechanic,
        ability: {
            ...mechanic.ability,
            // no roll exactly at zero
            condition: {
                type: 'any',
                conditions: [
                    {
                        type: 'scaleAtLeast',
                        who: 'self',
                        scale: 'scale',
                        value: 1,
                    },
                    {
                        type: 'not',
                        condition: {
                            type: 'scaleAtLeast',
                            who: 'self',
                            scale: 'scale',
                            value: 0,
                        },
                    },
                ],
            },
            effects: [
                EffectSchema.parse({
                    kind: 'check',
                    scale: 'scale',
                    dice: '1d10',
                    bonus: { formula: 'scale_scale' },
                    atLeast: 6,
                    success: [{ kind: 'extraTurn' }],
                }),
            ],
        } as CustomMechanic['ability'],
    };

    const signed = {
        ...rules,
        scales: { list: [{ ...rules.scales.list[0], min: -3, max: 3 }] },
    };

    const at = (value: number) =>
        previewOdds(morale, signed, 200, { id: 'scale', value });

    it('rolls below and above zero, not at it, with different odds', () => {
        const [below, zero, above] = [-3, 0, 3].map(at);

        expect(zero.fired).toBe(0);
        expect(
            previewMechanic(morale, signed, 1, { id: 'scale', value: 0 }).fired
        ).toBe(false);
        expect(below.fired).toBe(1);
        expect(above.fired).toBe(1);
        expect(below.extraTurn).toBeLessThan(0.35);
        expect(above.extraTurn).toBeGreaterThan(0.65);
    });
});
