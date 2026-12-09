import { describe, expect, it } from 'vitest';

import { makeT } from '@/lib/i18n/test/mock-t';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { mulberry32 } from '@/lib/utils/common/rng';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SheetTestInput } from '@/lib/utils/rules/systems/types';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { onSession } from '@/systems/wfrp/rules/session';
import { rollWfrpSheetTest } from '@/systems/wfrp/rules/sheet-test';
import {
    parseWfrpSheetExtra,
    wfrpSheetSpends,
} from '@/systems/wfrp/rules/sheet-test/extra';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import { wfrpPersistSessionUsed } from '@/systems/wfrp/rules/state-parts';
import type { BattleParticipant } from '@/types/battle';

const characteristics = {
    base: { int: 40, wp: 40, t: 40 },
    advances: {},
    skillAdvances: { cool: 5, endurance: 5 },
};

const KEY = 'skill:s1:a0';

const withEffects = (...effects: object[]): BattleParticipant => {
    const p = makeParticipant({ id: 'h' });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            resolvedAbilities: effects.map((e, i) =>
                resolved({
                    id: `a${i}`,
                    trigger: { event: 'passive' },
                    effects: [e],
                } as never)
            ),
        },
    };
};

const power = (over: object = {}) => ({
    kind: 'wfrpSessionPower',
    power: 'ignoreNegatives',
    ...over,
});

const run = (p: BattleParticipant, body: object, extra?: object, presetRoll = 33) => {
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

        expect(out.resourcesAfter).toEqual({ sessionUsed: [KEY] });
        expect(() =>
            run(withWfrpState(p, { sessionUsed: [KEY] }), cool, { power: KEY })
        ).toThrow(WFRP_ERRORS.POWER_USED);
    });

    it('autoPass turns a failed roll into a success', () => {
        const p = withEffects(power({ power: 'autoPass' }));

        expect((run(p, cool, undefined, 90).data as never as { outcome: string }).outcome).toBe('failure');
        expect(
            (run(p, cool, { power: KEY }, 90).data as never as { outcome: string }).outcome
        ).toBe('success');
    });

    it('a power for another test or situation is refused', () => {
        expect(() =>
            run(withEffects(power({ test: 'endurance' })), cool, { power: KEY })
        ).toThrow(WFRP_ERRORS.POWER_UNAVAILABLE);

        const cold = withEffects(power({ power: 'autoPass', test: 'endurance', when: 'cold' }));

        expect(() =>
            run(cold, { skill: 'endurance' }, { power: KEY })
        ).toThrow(WFRP_ERRORS.POWER_UNAVAILABLE);
        expect(
            run(cold, { skill: 'endurance' }, { power: KEY, situations: ['cold'] })
                .resourcesAfter
        ).toEqual({ sessionUsed: [KEY] });
    });

    it('parses and counts the power as a spend', () => {
        expect(parseWfrpSheetExtra({ power: KEY })).toBeDefined();
        expect(parseWfrpSheetExtra({ power: 5 })).toBeUndefined();
        expect(wfrpSheetSpends({ power: KEY })).toEqual(['sessionUsed']);
    });
});

describe('sessionUsed lifecycle', () => {
    it('onSession clears it', () => {
        expect(onSession({ sessionUsed: [KEY], fortune: 0 }, {})).not.toHaveProperty('sessionUsed');
    });

    it('persists the battle state on top of the stored list', () => {
        const p = withWfrpState(makeParticipant({ id: 'h' }), {
            sessionUsed: ['b'],
        });

        const out = wfrpPersistSessionUsed(
            { participant: p } as never,
            { resources: { sessionUsed: ['a'] } } as never
        );

        expect(out.resources.sessionUsed).toEqual(['a', 'b']);
        expect(wfrpState(p).sessionUsed).toEqual(['b']);
    });
});
