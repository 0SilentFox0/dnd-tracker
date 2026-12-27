import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import {
    stripPlayerHiddenRules,
    stripPlayerHiddenStored,
} from '@/lib/utils/rules/player-hidden';
import { READY_SCALES } from '@/lib/utils/rules/scales/ready/catalog';
import {
    type Scale,
    SCALE_COLORS,
    ScaleSchema,
} from '@/lib/utils/rules/scales/schema';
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

const omen = { ...threshold('omen', []), name: 'Omen of ruin' };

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
        trigger: { event: 'turnStart' },
        effects: [effect],
    },
});

const change = (of: string, amount: number | { formula: string } = 1) => ({
    kind: 'changeScale',
    scale: of,
    amount,
    target: 'self',
    op: 'add',
});

const rules: Ruleset = {
    ...parseRules({ system: { key: 'homm', modules: [] } }),
    scales: { list: [doom, hope], seeded: [] } as never,
    customMechanics: {
        list: [
            mechanic('writes', change('doom')),
            mechanic('reads', change('hope', { formula: 'scale_doom_chance' })),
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
    color: SCALE_COLORS[0],
    min: 0,
    max: 1,
    start: 0,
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

const json = (value: unknown) => JSON.parse(JSON.stringify(value));

const spend = change('doom');

const every = {
    ...rules,
    conditions: {
        ...rules.conditions,
        custom: [
            {
                key: 'custom:cursed',
                name: 'Cursed',
                description: 'a curse',
                markers: [],
                abilityEffects: [
                    { ...attack, flat: { formula: 'scale_doom' } },
                    { ...attack, flat: 2 },
                ],
            },
        ],
    },
    magicLayers: {
        ...MAGIC_LAYERS_DEFAULTS,
        payment: 'scale',
        scale: { id: 'doom', change: 'gain' },
        mana: {
            ...MAGIC_LAYERS_DEFAULTS.mana,
            max: { formula: 'scale_doom + 1' },
        },
        roll: {
            bonus: { formula: 'scale_doom' },
            atLeast: 10,
            perLevel: 1,
            fromLevel: 1,
            rolls: 'auto',
            onFail: {
                cost: 'full',
                effects: [spend, { ...attack, flat: 3 }],
            },
        },
    },
} as unknown as Ruleset;

const names = /scale_doom|"scale":"doom"|"id":"doom","change"/;

const checkEvery = (out: Ruleset) => {
    expect(JSON.stringify(out)).not.toMatch(names);
    expect(out.conditions.custom?.[0]).toMatchObject({
        name: 'Cursed',
        description: 'a curse',
        abilityEffects: [{ ...attack, flat: 2 }],
    });
    expect(out.magicLayers).toMatchObject({
        payment: 'scale',
        scale: null,
        mana: { max: 'slots' },
        roll: {
            bonus: 0,
            bonusHidden: true,
            onFail: { effects: [{ ...attack, flat: 3 }] },
        },
    });

    // what the player's client reads is what was sent, not the defaults
    const parsed = parseRules(json(out));

    expect(parsed.magicLayers).toMatchObject({
        payment: 'scale',
        scale: null,
        roll: { bonus: 0, bonusHidden: true },
    });
    expect(parsed.conditions.custom).toHaveLength(1);
};

describe('every section that can name a scale', () => {
    it('loses the use of a hidden one in the parsed rules', () => {
        checkEvery(stripPlayerHiddenRules(every));
    });

    it('loses it in the stored JSON too', () => {
        checkEvery(stripPlayerHiddenStored(json(every)));
    });
});

describe('a hidden scale a player has no screen for', () => {
    const only = (over: Partial<Scale>) =>
        ({
            ...rules,
            scales: {
                list: [
                    scale('rage', {
                        ...over,
                        visibleTo: 'dm',
                        ready: 'courage',
                    }),
                    hope,
                ],
                seeded: [],
            },
        }) as Ruleset;

    it.each([
        ['disabled', { enabled: false }],
        ['for creatures only', { appliesTo: 'units' as const }],
    ])('is not sent when %s, and is not seeded again', (_, over) => {
        for (const out of [
            stripPlayerHiddenRules(only(over)),
            stripPlayerHiddenStored(json(only(over))),
        ]) {
            expect(out.scales.list.map((s: { id: string }) => s.id)).toEqual([
                'hope',
            ]);
            expect(out.scales.seeded).toContain('courage');
        }
    });
});

describe('what cannot be read or is removed', () => {
    it('never sends an unreadable entry of a list', () => {
        const out = stripPlayerHiddenStored({
            scales: {
                list: [
                    json(hope),
                    { id: 'x', visibleTo: 'dm', description: 'the secret' },
                ],
            },
            customMechanics: { list: [{ id: 'y', note: 'the secret' }] },
            conditions: { custom: [{ note: 'the secret' }] },
        });

        expect(JSON.stringify(out)).not.toContain('the secret');
        expect(out.scales?.list).toHaveLength(1);
    });

    it('marks a removed ready mechanic as seeded', () => {
        const ready = {
            ...mechanic('m', change('doom')),
            ready: 'courage',
        };

        const out = stripPlayerHiddenStored(
            json({
                ...rules,
                customMechanics: { list: [ready], seeded: [] },
            })
        ) as Ruleset;

        expect(out.customMechanics.seeded).toContain('courage');
    });

    it('does not take a class column for a scale', () => {
        const column = mechanic('column', {
            kind: 'heal',
            amount: { scale: 'doom' },
        });

        const out = stripPlayerHiddenRules({
            ...rules,
            customMechanics: { list: [column] } as never,
        });

        expect(out.customMechanics.list).toHaveLength(1);
    });
});

describe('a mechanic the DM keeps out of the book', () => {
    const list = [
        { ...mechanic('quiet', change('hope')), inBook: false },
        {
            ...mechanic('quiet-ready', change('hope')),
            ready: 'courage',
            inBook: false,
        },
        mechanic('loud', change('hope')),
    ];

    const off = {
        ...rules,
        scales: { list: [hope], seeded: [] },
        customMechanics: { list, seeded: [] },
    } as unknown as Ruleset;

    it.each([
        ['parsed', () => stripPlayerHiddenRules(off)],
        ['stored', () => stripPlayerHiddenStored(json(off)) as Ruleset],
    ])('is not sent in the %s rules, and is not seeded again', (_, cut) => {
        const out = cut();

        expect(out.customMechanics.list.map((m) => m.id)).toEqual(['loud']);
        expect(out.customMechanics.seeded).toEqual(['courage']);
        expect(
            parseRules(json(out)).customMechanics.list.map((m) => m.id)
        ).toEqual(['loud']);
    });

    it('leaves a section with nothing to cut as it was', () => {
        const stored = { customMechanics: { seeded: ['courage'] } };

        expect(stripPlayerHiddenStored(stored)).toEqual(stored);
    });
});

describe.each(['all', 'allies', 'dm'] as const)(
    'a scale visible to %s with its texts',
    (visibleTo) => {
        const told = {
            ...rules,
            scales: {
                list: [{ ...doom, visibleTo, thresholds: [omen] }],
                seeded: [],
            },
            magicLayers: every.magicLayers,
        } as Ruleset;

        it('reaches a player only when it is not the DM’s own', () => {
            for (const out of [
                stripPlayerHiddenRules(told),
                stripPlayerHiddenStored(json(told)),
            ]) {
                const sent = JSON.stringify(out);

                expect(sent.includes('the secret')).toBe(visibleTo !== 'dm');
                expect(sent.includes('Omen of ruin')).toBe(visibleTo !== 'dm');
                expect(sent.includes('"on":"longRest"')).toBe(
                    visibleTo !== 'dm'
                );
            }
        });
    }
);
