import { describe, expect, it } from 'vitest';

import { SHEET_SLOT } from '../../slots';
import { woundsMax } from '../derive';
import { DEFAULT_CHARACTERISTICS } from '../keys';
import { wfrpSheetBlock } from '../sheet-block';

import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';

const block = (input: Omit<Parameters<typeof wfrpSheetBlock>[0], 'rules'>) =>
    SHEET_SLOT.read(
        wfrpSheetBlock({ ...input, rules: { system: { key: 'wfrp' } } })
    )!;

describe('wfrpSheetBlock sin', () => {
    it('reads Sin from resources, 0 when absent', () => {
        expect(
            block({
                characteristics: DEFAULT_CHARACTERISTICS,
                resources: { sin: 4 },
            }).sin
        ).toBe(4);
        expect(
            block({ characteristics: DEFAULT_CHARACTERISTICS, resources: {} })
                .sin
        ).toBe(0);
    });
});

describe('wfrpSheetBlock corruption', () => {
    const mutation = {
        id: 'm',
        at: '2026-01-01T00:00:00.000Z',
        kind: 'physical' as const,
        roll: 1,
        text: 'x',
        effects: [
            {
                type: 'characteristic' as const,
                key: 'ws' as const,
                amount: -10,
            },
            { type: 'move' as const, amount: -1 },
            { type: 'maxWounds' as const, amount: 2 },
        ],
    };

    it('exposes mod, effective move/wounds and the corruption block', () => {
        const result = block({
            characteristics: {
                ...DEFAULT_CHARACTERISTICS,
                corruption: { points: 4, mutations: [mutation] },
            },
            resources: {},
        });

        expect(
            result.characteristics.find((c) => c.key === 'ws')
        ).toMatchObject({ base: 30, advances: 0, value: 20, mod: -10 });
        expect(result.characteristics.find((c) => c.key === 't')?.mod).toBe(0);
        expect(result.move.value).toBe(3);
        expect(result.wounds.max).toBe(woundsMax(DEFAULT_CHARACTERISTICS) + 2);
        expect(result.corruption).toEqual({
            points: 4,
            threshold: 6,
            mutations: [mutation],
        });
    });

    it('defaults without corruption', () => {
        expect(
            block({ characteristics: DEFAULT_CHARACTERISTICS, resources: {} })
                .corruption
        ).toEqual({ points: 0, threshold: 6, mutations: [] });
    });
});

describe('wfrpSheetBlock situational', () => {
    const withTalents = (...effects: object[]) => {
        const p = makeParticipant({ id: 'h' });

        return {
            ...p,
            battleData: {
                ...p.battleData,
                resolvedAbilities: effects.map((e, i) =>
                    resolved({
                        id: `a${i}`,
                        name: 'Alms Charm',
                        trigger: { event: 'passive' },
                        effects: [e],
                    } as never)
                ),
            },
        };
    };

    const input = (participant?: ReturnType<typeof withTalents>) => ({
        characteristics: DEFAULT_CHARACTERISTICS,
        resources: {},
        participant,
    });

    it('lists self-targeted passive mods that carry a declarable situation', () => {
        const alms = {
            kind: 'wfrpTestMod',
            test: 'charm',
            advantage: 'advantage',
            when: 'begging',
        };

        expect(block(input(withTalents(alms))).situational).toEqual([
            { test: 'charm', when: 'begging', source: 'Alms Charm' },
        ]);
    });

    it('skips unconditional, engine-only and aura mods; absent without any', () => {
        const mods = [
            { kind: 'wfrpTestMod', test: 'cool', advantage: 'advantage' },
            { kind: 'wfrpTestMod', test: 'wp', sl: 1, when: 'magick' },
            {
                kind: 'wfrpTestMod',
                test: 'cool',
                sl: 1,
                when: 'fear',
                target: 'allAllies',
                rangeFt: 30,
            },
        ];

        expect(block(input(withTalents(...mods))).situational).toBeUndefined();
        expect(block(input()).situational).toBeUndefined();
    });
});
