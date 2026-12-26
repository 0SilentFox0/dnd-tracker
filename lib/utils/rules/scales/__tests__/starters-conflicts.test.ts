import { describe, expect, it } from 'vitest';

import { activeThresholds, scaleConflicts } from '../conflicts';
import { ScaleSchema } from '../schema';
import { buildStarter, SCALE_STARTER_IDS } from '../starters';

import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { Ruleset } from '@/lib/utils/rules/schema';

const t = (key: string) => key.split('.').pop() as string;

const rulesWith = (list: unknown[], mechanics: unknown[] = []): Ruleset => ({
    ...DEFAULT_RULES,
    scales: { list: list as never },
    customMechanics: { list: mechanics as never },
});

const mechanic = (effects: unknown[], ready?: string) => ({
    id: 'm',
    name: 'M',
    enabled: true,
    ready,
    appliesTo: 'all',
    ability: { id: 'm', name: 'M', trigger: { event: 'turnStart' }, effects },
});

describe('scale starters', () => {
    it.each(SCALE_STARTER_IDS)('%s passes the schema', (id) => {
        const scale = buildStarter(id, t, new Set());

        expect(ScaleSchema.safeParse(scale).error).toBeUndefined();
    });

    it('takes a free id', () => {
        expect(buildStarter('fatigue', t, new Set(['fatigue'])).id).toBe(
            'fatigue_2'
        );
    });
});

describe('scaleConflicts', () => {
    const fatigue = buildStarter('fatigue', t, new Set());

    it('is silent for a scale that recovers', () => {
        expect(scaleConflicts(rulesWith([fatigue]))).toEqual([]);
    });

    it('warns about an unknown and a disabled scale', () => {
        const codes = scaleConflicts(
            rulesWith(
                [{ ...fatigue, enabled: false }],
                [
                    mechanic([
                        { kind: 'changeScale', scale: 'fatigue', op: 'add' },
                        {
                            kind: 'damageBonus',
                            formula: 'scale_ghost + 1',
                        },
                    ]),
                ]
            )
        ).map((c) => c.code);

        expect(codes).toEqual(['unknownScale', 'disabledScale']);
    });

    it('does not take a class column for a scale', () => {
        const rules = rulesWith(
            [fatigue],
            [mechanic([{ kind: 'heal', amount: { scale: 'rage' } }])]
        );

        expect(scaleConflicts(rules)).toEqual([]);
    });

    it('warns when nothing changes it and a threshold is outside', () => {
        const scale = {
            ...fatigue,
            recovery: [],
            thresholds: [{ ...fatigue.thresholds[0], value: 9 }],
        };

        expect(scaleConflicts(rulesWith([scale])).map((c) => c.code)).toEqual([
            'nothingChanges',
            'thresholdOutOfRange',
        ]);
    });

    it('warns about courage beside another extra turn', () => {
        const rules = rulesWith(
            [{ ...fatigue, ready: 'courage' }],
            [mechanic([{ kind: 'extraTurn' }])]
        );

        expect(scaleConflicts(rules).map((c) => c.code)).toContain(
            'courageExtraTurn'
        );
    });
});

describe('activeThresholds', () => {
    it('keeps every met one', () => {
        const list = [
            { when: 'atMost' as const, value: 5 },
            { when: 'atMost' as const, value: 2 },
            { when: 'atLeast' as const, value: 4 },
        ];

        expect(activeThresholds(list, 2)).toEqual(list.slice(0, 2));
    });
});
