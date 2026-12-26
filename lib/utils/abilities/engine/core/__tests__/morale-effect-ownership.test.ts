import { describe, expect, it } from 'vitest';

import { courageIn, withCourage } from '@/lib/test/courage';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const change = {
    kind: 'changeScale',
    scale: 'courage',
    op: 'add',
    amount: 1,
    target: 'self',
} as const;

const owner = (effects: object[], limits?: { perBattle: number }) =>
    makeParticipant({
        id: 'a',
        abilities: [
            resolved({
                trigger: { event: 'roundStart' },
                limits,
                effects: effects as never,
            }),
        ],
    });

const run = (o: ReturnType<typeof owner>, system: { key: string }) =>
    runAbilities(
        [o],
        { type: 'roundStart' },
        { rules: { ...DEFAULT_RULES, system }, round: 2, rng: seq(0) }
    );

describe('a scale change belongs to the scale, not to a module', () => {
    it.each([['dnd5e'], ['homm']])('%s: needs the scale', (key) => {
        const without = owner([change]);

        const r = run(without, { key });

        expect(r.messages).toEqual([]);
        expect(r.participants[0].battleData.scales).toBeUndefined();
        expect(
            courageIn(run(withCourage(without, 0), { key }).participants[0])
        ).toBe(1);
    });
});

describe('inactive-module effects never run', () => {
    const ward = { kind: 'wfrpWard', value: 9, target: 'self' } as const;

    it('randomOf option of another system does nothing in bare dnd5e', () => {
        const o = owner([{ kind: 'randomOf', options: [ward] }]);

        const r = run(o, { key: 'dnd5e' });

        expect({
            ...r.participants[0],
            battleData: {
                ...r.participants[0].battleData,
                abilityUsage: o.battleData.abilityUsage,
            },
        }).toEqual(o);
        expect(r.messages).toEqual([]);
    });

    it('an ability whose effects are all filtered spends no charge, is not fired and logs nothing', () => {
        const o = owner([ward], { perBattle: 1 });

        const r = run(o, { key: 'dnd5e' });

        expect(r.fired).toEqual([]);
        expect(r.participants[0]).toEqual(o);
        expect(r.messages).toEqual([]);
        expect(run(o, { key: 'wfrp' }).fired).not.toEqual([]);
    });
});
