import { describe, expect, it } from 'vitest';

import {
    change,
    condition,
    floor,
    packOf,
    rulesWith,
    scale,
    UNIT_ID,
} from './kit';

import { mulberry32 } from '@/lib/utils/common/rng';
import {
    type CustomMechanic,
    CustomMechanicSchema,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { droppedPaths } from '@/lib/utils/rules/share/check';
import { planImport } from '@/lib/utils/rules/share/plan';

const rnd = mulberry32(20261227);

const int = (n: number) => Math.floor(rnd() * n);

const one = <T>(list: readonly T[]) => list[int(list.length)];

const SCALES = ['fear', 'fear_2', 'rage'];

const EFFECTS: (() => object)[] = [
    () => change(one(SCALES)),
    () => ({ kind: 'note', text: `note ${int(100)}` }),
    () => ({
        kind: 'applyCondition',
        condition: 'custom:tired',
        duration: { rounds: 1 + int(3) },
    }),
    () => ({
        kind: 'check',
        dice: '1d20',
        atLeast: 1 + int(20),
        bonus: {
            formula: `scale_${one(SCALES)} + floor(scale_${one(SCALES)}_chance / 10)`,
        },
        scale: one(SCALES),
        success: [{ kind: 'extraTurn' }],
    }),
];

const generate = (i: number): CustomMechanic =>
    CustomMechanicSchema.parse({
        id: `m${i}`,
        name: `Mechanic ${i}`,
        enabled: int(2) === 0,
        appliesTo: one(['all', 'heroes', 'units']),
        ...(int(4) === 0 && { inBook: false }),
        ability: {
            id: `m${i}`,
            name: `Mechanic ${i}`,
            ...(int(3) === 0 && { icon: 'ui:flame' }),
            trigger: {
                event: int(5) === 0 ? 'action' : 'turnStart',
            },
            ...(int(3) === 0 && { limits: { perRound: 1 + int(2) } }),
            effects: Array.from({ length: 1 + int(3) }, () => one(EFFECTS)()),
        },
    });

describe('export then import', () => {
    it('keeps 300 random mechanics whole', () => {
        const scales = [
            scale('fear'),
            scale('fear_2'),
            scale('rage', {
                thresholds: [
                    {
                        id: 't',
                        name: 'High',
                        when: 'atLeast',
                        value: 3,
                        effects: [floor('fear')],
                    },
                ],
            }),
        ];

        for (let batch = 0; batch < 10; batch++) {
            const rules = rulesWith({
                mechanics: Array.from({ length: 30 }, (_, i) =>
                    generate(batch * 30 + i)
                ),
                scales,
                conditions: [condition('tired')],
            });

            const { patch } = planImport(
                packOf(rules),
                rulesWith(),
                new Map([[UNIT_ID, []]]),
                {}
            );

            const added = patch?.customMechanics?.list ?? [];

            expect(added).toHaveLength(30);

            for (const mechanic of added) {
                const parsed = CustomMechanicSchema.parse(mechanic);

                expect(droppedPaths(mechanic, parsed)).toEqual([]);
            }

            expect(added.map((m) => ({ ...m, enabled: false }))).toEqual(
                rules.customMechanics.list.map((m) => ({
                    ...m,
                    enabled: false,
                }))
            );
        }
    });
});
