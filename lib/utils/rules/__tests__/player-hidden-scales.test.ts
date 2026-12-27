import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import {
    stripPlayerHiddenRules,
    stripPlayerHiddenStored,
} from '@/lib/utils/rules/player-hidden';
import { READY_SCALES } from '@/lib/utils/rules/scales/ready/catalog';
import { type Scale, ScaleSchema } from '@/lib/utils/rules/scales/schema';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';

const scale = (id: string, over: Partial<Scale> = {}): Scale =>
    ScaleSchema.parse({
        ...READY_SCALES.courage.build(3),
        ready: undefined,
        id,
        name: id,
        ...over,
    });

const threshold = (id: string, effects: unknown[]) => ({
    id,
    name: id,
    when: 'atLeast',
    value: 2,
    effects,
});

const attack = { kind: 'modifyStat', stat: 'attackBonus' };

const doom = scale('doom', {
    visibleTo: 'dm',
    description: 'the secret',
    recovery: [{ on: 'longRest', to: 'start' }],
    thresholds: [threshold('end', [{ ...attack, flat: -1 }])] as never,
});

const hope = scale('hope', {
    thresholds: [
        threshold('high', [
            { ...attack, flat: 1 },
            { ...attack, flat: { formula: 'scale_doom' } },
        ]),
    ] as never,
});

const mechanic = (id: string, effect: unknown) => ({
    id,
    name: id,
    enabled: true,
    appliesTo: 'all',
    ability: {
        id,
        name: id,
        trigger: { type: 'turnStart' },
        effects: [effect],
    },
});

const change = (of: string, amount: number | string = 1) => ({
    kind: 'changeScale',
    scale: of,
    amount,
    target: { side: 'self' },
});

const rules: Ruleset = {
    ...parseRules({ system: { key: 'homm', modules: [] } }),
    scales: { list: [doom, hope], seeded: [] } as never,
    customMechanics: {
        list: [
            mechanic('writes', change('doom')),
            mechanic('reads', change('hope', 'scale_doom_chance')),
            mechanic('clean', change('hope')),
            mechanic('near', change('doomed')),
        ],
    } as never,
};

const veiled = {
    ...doom,
    description: undefined,
    thresholds: [],
    recovery: [],
};

const check = (out: Ruleset) => {
    expect(out.scales.list[0]).toEqual(veiled);
    expect(out.scales.list[1].thresholds[0].effects).toEqual([
        { ...attack, flat: 1 },
    ]);
    expect(out.customMechanics.list.map((m) => m.id)).toEqual([
        'clean',
        'near',
    ]);
    expect(JSON.stringify(out)).not.toContain('the secret');
};

describe("the DM's own scale in the rules a player gets", () => {
    it('keeps what labels a number and loses the rest', () => {
        check(stripPlayerHiddenRules(rules));
    });

    it('does so in the stored JSON of a campaign row', () => {
        check(stripPlayerHiddenStored(JSON.parse(JSON.stringify(rules))));
    });

    it('changes nothing without such a scale', () => {
        const open = {
            scales: { list: [hope] },
            customMechanics: rules.customMechanics,
        };

        expect(stripPlayerHiddenStored(open)).toEqual(open);
    });

    it('takes a partial or broken stored value', () => {
        expect(stripPlayerHiddenStored(null)).toBeNull();
        expect(stripPlayerHiddenStored({ scales: 'x' })).toEqual({
            scales: 'x',
        });
    });
});
