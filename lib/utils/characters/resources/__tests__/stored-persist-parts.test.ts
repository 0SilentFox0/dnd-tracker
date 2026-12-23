import { beforeEach, describe, expect, it, vi } from 'vitest';

import { addBattleGains, hasAdditions, takeBackGains } from '../additions';
import { applyBattleResult, applyCharacterResources } from '../battle';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { poolValue } from '@/lib/utils/characters/resources/pools';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type {
    PersistAddition,
    PersistPart,
    StoredPart,
} from '@/lib/utils/rules/systems/types';

const fake = vi.hoisted(() => ({
    fromStored: [] as StoredPart[],
    persist: [] as PersistPart[],
    persistAdded: [] as PersistAddition[],
}));

vi.mock('@/lib/utils/rules/systems', () => ({
    ruleSystemOf: () => ({
        participant: {
            fromStored: fake.fromStored,
            persist: fake.persist,
            persistAdded: fake.persistAdded,
        },
    }),
}));

const rules = DEFAULT_RULES;

beforeEach(() => {
    fake.fromStored.length = 0;
    fake.persist.length = 0;
    fake.persistAdded.length = 0;
});

describe('participant.fromStored', () => {
    it('folds the parts in order and hands each the stored state and rules', () => {
        const seen: unknown[] = [];

        fake.fromStored.push(
            (p, ctx) => {
                seen.push(ctx.stored, ctx.rules);

                return {
                    ...p,
                    battleData: { ...p.battleData, attacksLeft: 1 },
                };
            },
            (p) => ({
                ...p,
                battleData: {
                    ...p.battleData,
                    attacksLeft: (p.battleData.attacksLeft ?? 0) + 10,
                },
            })
        );

        const stored = { resources: null, inspiration: null };

        const out = applyCharacterResources(
            createMockParticipant(),
            stored,
            rules
        );

        expect(out.battleData.attacksLeft).toBe(11);
        expect(seen).toEqual([stored, rules]);
    });

    it('without parts the participant is unchanged', () => {
        const p = createMockParticipant();

        expect(
            applyCharacterResources(
                p,
                { resources: null, inspiration: null },
                rules
            )
        ).toEqual(p);
    });
});

describe('participant.persist', () => {
    it('folds the parts in order, passing the accumulated resources on', () => {
        fake.persist.push(
            (_ctx, acc) => ({ resources: { ...acc.resources, fortune: 1 } }),
            (_ctx, acc) => ({
                resources: {
                    ...acc.resources,
                    sin: (poolValue(acc.resources, 'fortune') ?? 0) + 4,
                },
            })
        );

        const out = applyBattleResult({}, createMockParticipant(), rules);

        expect(out.fortune).toBe(1);
        expect(out.sin).toBe(5);
    });

    it('a part sees the participant and rules', () => {
        const p = createMockParticipant();

        let got: unknown;

        fake.persist.push((ctx, acc) => {
            got = ctx;

            return acc;
        });

        applyBattleResult({}, p, rules);

        expect(got).toEqual({ participant: p, rules });
    });
});

describe('participant.persistAdded', () => {
    const adding = (key: string, by: number): PersistAddition => ({
        key,
        add: (_ctx, { resources, record }) => ({
            resources: {
                ...resources,
                sin: (poolValue(resources, 'sin') ?? 0) + by,
            },
            record: { by, seen: record },
        }),
        takeBack: ({ resources }) => ({
            resources: {
                ...resources,
                sin: (poolValue(resources, 'sin') ?? 0) - by,
            },
        }),
    });

    it('folds the parts over the sheet, each with its own record', () => {
        fake.persistAdded.push(adding('a', 1), adding('b', 2));

        const added = addBattleGains(
            { resources: { sin: 4 }, records: { b: 'old', gone: 1 } },
            createMockParticipant(),
            rules
        );

        expect(added).toEqual({
            resources: { sin: 7 },
            records: {
                a: { by: 1, seen: undefined },
                b: { by: 2, seen: 'old' },
                gone: 1,
            },
        });
        expect(takeBackGains(added, rules)).toEqual({
            resources: { sin: 4 },
            records: { gone: 1 },
        });
    });

    it('the absolute write-back leaves the additions out', () => {
        fake.persistAdded.push(adding('a', 1));

        expect(
            applyBattleResult({ sin: 2 }, createMockParticipant(), rules).sin
        ).toBe(2);
    });

    it('without parts there is nothing to record', () => {
        expect(hasAdditions(rules)).toBe(false);
        expect(
            addBattleGains(
                { resources: { sin: 2 } },
                createMockParticipant(),
                rules
            )
        ).toEqual({ resources: { sin: 2 } });
    });
});
