import { describe, expect, it } from 'vitest';

import { makeT } from '@/lib/i18n/test/mock-t';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import {
    mergeResourcesAfter,
    sameStored,
} from '@/lib/utils/characters/resources/merge-after';
import { readResources } from '@/lib/utils/characters/resources/schema';
import { mulberry32 } from '@/lib/utils/common/rng';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SheetTestInput } from '@/lib/utils/rules/systems/types';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { sessionUsedOf } from '@/systems/wfrp/rules/percentile/session-power';
import { wfrpAddSessionUsed } from '@/systems/wfrp/rules/persist-added';
import { onSession } from '@/systems/wfrp/rules/session';
import { rollWfrpSheetTest } from '@/systems/wfrp/rules/sheet-test';
import {
    parseWfrpSheetExtra,
    wfrpSheetSpends,
} from '@/systems/wfrp/rules/sheet-test/extra';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import { wfrpFromStored } from '@/systems/wfrp/rules/state-parts';
import type { BattleParticipant } from '@/types/battle';

const characteristics = {
    base: { int: 40, wp: 40, t: 40 },
    advances: {},
    skillAdvances: { cool: 5, endurance: 5 },
};

const SRC = 'cm9x2k4f70000abcd1234efgh';

const KEY = `skill:${SRC}:a0`;

const withEffects = (...effects: object[]): BattleParticipant => {
    const p = makeParticipant({ id: 'h' });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            resolvedAbilities: effects.map((e, i) =>
                resolved(
                    {
                        id: `a${i}`,
                        trigger: { event: 'passive' },
                        effects: [e],
                    } as never,
                    { id: SRC }
                )
            ),
        },
    };
};

const power = (over: object = {}) => ({
    kind: 'wfrpSessionPower',
    power: 'ignoreNegatives',
    ...over,
});

const run = (
    p: BattleParticipant,
    body: object,
    extra?: object,
    presetRoll = 33
) => {
    const r = rollWfrpSheetTest({
        participant: p,
        character: { characteristics },
        body: { kind: 'test', difficulty: 'average', ...body } as never,
        extra,
        rules: DEFAULT_RULES,
        rng: mulberry32(1),
        inspiration: false,
        t: makeT(),
        presetRoll,
    } as SheetTestInput);

    if (r.kind !== 'system') throw new Error('expected a system result');

    return r;
};

const cool = { skill: 'cool' };

const penalties = [
    { kind: 'wfrpTestMod', test: 'cool', sl: -2 },
    { kind: 'wfrpTestMod', test: 'cool', advantage: 'disadvantage' },
];

describe('wfrpSessionPower on the sheet', () => {
    it('ignoreNegatives drops negative SL and disadvantage', () => {
        const p = withEffects(power(), ...penalties);

        const base = run(withEffects(), cool).data as never as {
            sl: number;
        };

        const hit = run(p, cool).data as never as { sl: number; mode: string };

        const free = run(p, cool, { power: KEY }).data as never as {
            sl: number;
            mode: string;
            power: string;
        };

        expect(hit.mode).toBe('disadvantage');
        expect(free.mode).toBe('normal');
        expect(free.sl).toBe(base.sl);
        expect(free.power).toBe('ignoreNegatives');
    });

    it('spends the power: sessionUsed is written, a second use is a 409', () => {
        const p = withEffects(power());

        const out = run(p, cool, { power: KEY });

        expect(out.resourcesAfter).toEqual({ sessionUsed: { [KEY]: 1 } });
        expect(() =>
            run(withWfrpState(p, { sessionUsed: [KEY] }), cool, { power: KEY })
        ).toThrow(WFRP_ERRORS.POWER_USED);
    });

    it('autoPass turns a failed roll into a success', () => {
        const p = withEffects(power({ power: 'autoPass' }));

        expect(
            (run(p, cool, undefined, 90).data as never as { outcome: string })
                .outcome
        ).toBe('failure');
        expect(
            (
                run(p, cool, { power: KEY }, 90).data as never as {
                    outcome: string;
                }
            ).outcome
        ).toBe('success');
    });

    it('a power for another test or situation is refused', () => {
        expect(() =>
            run(withEffects(power({ test: 'endurance' })), cool, { power: KEY })
        ).toThrow(WFRP_ERRORS.POWER_UNAVAILABLE);

        const cold = withEffects(
            power({ power: 'autoPass', test: 'endurance', when: 'cold' })
        );

        expect(() => run(cold, { skill: 'endurance' }, { power: KEY })).toThrow(
            WFRP_ERRORS.POWER_UNAVAILABLE
        );
        expect(
            run(
                cold,
                { skill: 'endurance' },
                { power: KEY, situations: ['cold'] }
            ).resourcesAfter
        ).toEqual({ sessionUsed: { [KEY]: 1 } });
    });

    it('parses and counts the power as a spend', () => {
        expect(parseWfrpSheetExtra({ power: KEY })).toBeDefined();
        expect(parseWfrpSheetExtra({ power: 5 })).toBeUndefined();
        expect(wfrpSheetSpends({ power: KEY })).toEqual(['sessionUsed']);
    });
});

describe('sessionUsed lifecycle', () => {
    it('onSession clears it', () => {
        expect(
            onSession({ sessionUsed: { [KEY]: 1 }, fortune: 0 }, {})
        ).not.toHaveProperty('sessionUsed');
    });

    it('persists the battle state on top of the stored list', () => {
        const p = withWfrpState(makeParticipant({ id: 'h' }), {
            sessionUsed: ['b'],
        });

        const out = wfrpAddSessionUsed.add(
            { participant: p } as never,
            { resources: { sessionUsed: { a: 1 } } } as never
        );

        expect(out.resources.sessionUsed).toEqual({ a: 1, b: 1 });
        expect(wfrpState(p).sessionUsed).toEqual(['b']);
    });

    it('survives readResources and a legacy array still reads', () => {
        const stored = { fortune: 2, sessionUsed: { [KEY]: 1 } };

        expect(readResources(stored)).toEqual(stored);
        expect(sessionUsedOf(readResources(stored))).toEqual([KEY]);
        expect(sessionUsedOf({ sessionUsed: [KEY] })).toEqual([KEY]);
    });

    it('stored row -> participant -> second use is a 409 -> session reset frees it', () => {
        const stored = readResources({ sessionUsed: { [KEY]: 1 } });

        const p = wfrpFromStored(withEffects(power()), {
            stored: { resources: stored, inspiration: null },
        } as never);

        expect(wfrpState(p).sessionUsed).toEqual([KEY]);
        expect(() => run(p, cool, { power: KEY })).toThrow(
            WFRP_ERRORS.POWER_USED
        );

        const fresh = readResources(onSession(stored, {}));

        expect(sessionUsedOf(fresh)).toEqual([]);
    });

    it('a cuid-length key is not dropped by the schema', () => {
        expect(KEY.length).toBeGreaterThan(30);
        expect(
            readResources({ sessionUsed: { [KEY]: 1 } }).sessionUsed
        ).toEqual({ [KEY]: 1 });
    });

    it('missing pool equals 0 in the stale comparison', () => {
        expect(sameStored(undefined, 0)).toBe(true);
        expect(sameStored(1, undefined)).toBe(false);
    });

    it('the locked merge keeps entries a concurrent writer stored', () => {
        const now = readResources({ fortune: 2, sessionUsed: { other: 1 } });

        const out = mergeResourcesAfter(now, { sessionUsed: { [KEY]: 1 } });

        expect(out.sessionUsed).toEqual({ other: 1, [KEY]: 1 });
        expect(mergeResourcesAfter(out, { fortune: 1 })).toMatchObject({
            fortune: 1,
            sessionUsed: { other: 1, [KEY]: 1 },
        });
    });
});
