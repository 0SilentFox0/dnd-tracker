import { describe, expect, it } from 'vitest';

import {
    change,
    condition,
    type Content,
    floor,
    mechanic,
    packOf,
    rulesWith,
    scale,
    UNIT_ID,
} from './kit';

import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import { READY_SCALES } from '@/lib/utils/rules/scales/ready/catalog';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import { sectionSchemas } from '@/lib/utils/rules/section-shapes';
import {
    MAX_CONDITIONS,
    type RulesPack,
} from '@/lib/utils/rules/share/pack';
import {
    type EntryChoice,
    type ImportPlan,
    planImport,
} from '@/lib/utils/rules/share/plan';

const plan = (
    pack: RulesPack,
    rules: Ruleset,
    choices: Record<string, EntryChoice> = {},
    refs = new Map<string, string[]>()
) => planImport(pack, rules, refs, choices);

const apply = (rules: Ruleset, result: ImportPlan): Ruleset => {
    const { patch } = result;

    return {
        ...rules,
        customMechanics: {
            ...rules.customMechanics,
            ...patch?.customMechanics,
        },
        scales: { ...rules.scales, ...patch?.scales },
        conditions: {
            ...rules.conditions,
            custom: [
                ...(rules.conditions.custom ?? []),
                ...(patch?.conditions?.custom ?? []),
            ],
        },
    } as Ruleset;
};

const note = (text = 'x') => [{ kind: 'note', text }];

const source = (content: Content = {}) =>
    packOf(
        rulesWith({
            mechanics: [mechanic('a', [change('fear'), ...note()])],
            scales: [scale('fear')],
            ...content,
        })
    );

const entry = (result: ImportPlan, key: string) =>
    result.entries.find((e) => e.key === key);

const patched = (result: ImportPlan) => ({
    mechanics: result.patch?.customMechanics?.list ?? [],
    scales: result.patch?.scales?.list ?? [],
    conditions: result.patch?.conditions?.custom ?? [],
});

describe('planImport', () => {
    it('adds everything to an empty campaign, switched off', () => {
        const result = plan(source(), rulesWith());

        const { mechanics, scales } = patched(result);

        expect(result.entries.map((e) => e.choice)).toEqual(['take', 'take']);
        expect(mechanics.map((m) => m.enabled)).toEqual([false]);
        expect(scales.map((s) => s.enabled)).toEqual([false]);
        expect(entry(result, 'mechanic:0')?.needs).toEqual(['scale:0']);
        expect(result.foreignSystem).toBe(false);
    });

    it('says the same entry is already there', () => {
        const rules = rulesWith({
            mechanics: [mechanic('other', [change('fear'), ...note()])],
            scales: [scale('fear')],
        });

        rules.customMechanics.list[0] = {
            ...rules.customMechanics.list[0],
            name: 'Mechanic a',
            ability: {
                ...rules.customMechanics.list[0].ability,
                name: 'Mechanic a',
            },
        };

        const result = plan(source(), rules);

        expect(result.entries.map((e) => [e.choice, e.same])).toEqual([
            ['existing', true],
            ['existing', true],
        ]);
        expect(result.patch).toBeNull();
    });

    it('gives a new id to another mechanic with the same id and numbers its name', () => {
        const rules = rulesWith({
            mechanics: [mechanic('a', note('different'))],
        });

        const result = plan(source({ mechanics: [mechanic('a', note())] }), rules);

        const added = patched(result).mechanics[1];

        expect(added).toMatchObject({ id: 'a-2', name: 'Mechanic a 2' });
        expect(added.ability).toMatchObject({
            id: 'a-2',
            name: 'Mechanic a 2',
        });
        expect(entry(result, 'mechanic:0')?.warnings).toContainEqual({
            code: 'renamed',
        });
    });

    it('lets the DM bind to their own scale or keep a separate one', () => {
        const rules = rulesWith({ scales: [scale('fear', { max: 9 })] });

        const separate = plan(source(), rules);

        expect(entry(separate, 'scale:0')).toMatchObject({
            allowed: ['separate', 'existing', 'skip'],
            choice: 'separate',
        });
        expect(patched(separate).scales[1]).toMatchObject({
            id: 'fear_2',
            name: 'Scale fear 2',
        });
        expect(patched(separate).mechanics[0].ability.effects[0]).toMatchObject(
            { scale: 'fear_2' }
        );

        const bound = plan(source(), rules, { 'scale:0': 'existing' });

        expect(bound.patch?.scales).toBeUndefined();
        expect(patched(bound).mechanics[0].ability.effects[0]).toMatchObject({
            scale: 'fear',
        });
    });

    it('makes a skipped scale the reason its mechanic cannot be taken', () => {
        const result = plan(source(), rulesWith(), { 'scale:0': 'skip' });

        expect(entry(result, 'mechanic:0')).toMatchObject({
            allowed: ['skip'],
            problems: [{ code: 'refMissing', names: ['Scale fear'] }],
        });
        expect(result.patch).toBeNull();
    });

    it('refuses a scale neither the file nor the campaign has', () => {
        const pack = { ...source(), scales: [] };

        expect(entry(plan(pack, rulesWith()), 'mechanic:0')?.problems).toEqual([
            { code: 'refMissing', names: ['fear'] },
        ]);
    });

    it('gives a condition with a taken key a new one and rewrites who applies it', () => {
        const content = {
            mechanics: [
                mechanic('a', [
                    {
                        kind: 'applyCondition',
                        condition: 'custom:tired',
                        duration: { rounds: 1 },
                    },
                ]),
            ],
            scales: [],
            conditions: [condition('tired', { description: 'one' })],
        };

        const rules = rulesWith({
            conditions: [condition('tired', { description: 'two' })],
        });

        const result = plan(source(content), rules);

        expect(patched(result).conditions.map((c) => c.key)).toEqual([
            'custom:tired-2',
        ]);
        expect(patched(result).mechanics[0].ability.effects[0]).toMatchObject({
            condition: 'custom:tired-2',
        });
    });

    it('skips a ready mechanic the campaign has, or copies it as its own', () => {
        const rules = parseRules({ system: { key: 'homm' } });

        const built = { ...READY_MECHANICS.courage.build(rules), name: 'Brave' };

        const scales = [READY_SCALES.courage.build(3)];

        const pack = packOf(
            rulesWith({ mechanics: [{ ...built, appliesTo: 'units' }], scales })
        );

        const target = rulesWith({ mechanics: [built], scales });

        const skipped = plan(pack, target);

        expect(entry(skipped, 'mechanic:0')).toMatchObject({
            allowed: ['skip', 'separate'],
            choice: 'skip',
        });
        expect(entry(skipped, 'scale:0')?.choice).toBe('existing');

        const copied = patched(
            plan(pack, target, { 'mechanic:0': 'separate' })
        ).mechanics[1];

        expect(copied.ready).toBeUndefined();
        expect(copied.id).toBe('courage-2');
    });

    it('marks a ready scale as given', () => {
        const pack = packOf(
            rulesWith({ scales: [READY_SCALES.courage.build(3)] })
        );

        expect(plan(pack, rulesWith()).patch?.scales?.seeded).toEqual([
            'courage',
        ]);
    });

    it('stops at the room there is', () => {
        const full = Array.from({ length: 30 }, (_, i) =>
            mechanic(`m${i}`, note(String(i)))
        );

        const result = plan(
            source({ mechanics: [mechanic('a', note())], scales: [] }),
            rulesWith({ mechanics: full })
        );

        expect(result.room.mechanic).toBe(0);
        expect(entry(result, 'mechanic:0')).toMatchObject({
            allowed: ['skip'],
            problems: [{ code: 'limit' }],
        });

        const scales = Array.from({ length: 8 }, (_, i) => scale(`s${i}`));

        expect(
            entry(plan(source(), rulesWith({ scales })), 'scale:0')?.problems
        ).toEqual([{ code: 'limit' }]);
    });

    it('takes a file of another system and names the module an effect needs', () => {
        const rules = parseRules({ system: { key: 'wfrp' } });

        const result = plan(
            source({
                mechanics: [
                    mechanic('a', note()),
                    mechanic('b', [
                        {
                            kind: 'applyCondition',
                            condition: 'poisoned',
                            duration: { rounds: 1 },
                        },
                    ]),
                ],
                scales: [],
            }),
            rules
        );

        expect(result.foreignSystem).toBe(true);
        expect(entry(result, 'mechanic:0')?.choice).toBe('take');
        expect(entry(result, 'mechanic:1')).toMatchObject({
            allowed: ['skip'],
            problems: [{ code: 'conditionOutside', names: ['poisoned'] }],
        });
    });

    it('warns about fields it drops and keeps the other entries past a broken one', () => {
        const pack = source({
            mechanics: [
                mechanic('a', note()),
                mechanic('b', note()),
                mechanic('c', note('c')),
            ],
            scales: [],
        });

        (pack.mechanics[0] as { extra?: number }).extra = 1;
        pack.mechanics[1] = { id: 'broken' };

        const result = plan(pack, rulesWith());

        expect(entry(result, 'mechanic:0')?.warnings).toEqual([
            { code: 'unknownFields', names: ['extra'] },
        ]);
        expect(entry(result, 'mechanic:1')?.problems[0].code).toBe('invalid');
        expect(entry(result, 'mechanic:2')?.choice).toBe('take');
    });

    it.each([
        [[UNIT_ID], 'take', []],
        [[], 'skip', [{ code: 'refMissing', names: ['Wolf'] }]],
        [[UNIT_ID, UNIT_ID], 'skip', [{ code: 'refTwice', names: ['Wolf'] }]],
    ])('matches a row by name: %j', (found, choice, problems) => {
        const pack = packOf(
            rulesWith({
                mechanics: [
                    mechanic('a', [{ kind: 'summon', unitId: UNIT_ID }]),
                ],
            }),
            new Map([[UNIT_ID, { kind: 'units', name: 'Wolf' }]])
        );

        const result = plan(
            pack,
            rulesWith(),
            {},
            new Map([[pack.refs?.[0].id as string, found]])
        );

        expect(entry(result, 'mechanic:0')).toMatchObject({
            choice,
            problems,
        });
    });

    it('refuses a raw id of another campaign', () => {
        const pack = source({
            mechanics: [mechanic('a', note())],
            scales: [],
        });

        (pack.mechanics[0] as { ability: { effects: object[] } }).ability = {
            ...(pack.mechanics[0] as { ability: object }).ability,
            trigger: { event: 'action' },
            effects: [{ kind: 'summon', unitId: UNIT_ID }],
        } as never;

        expect(entry(plan(pack, rulesWith()), 'mechanic:0')?.problems).toEqual([
            { code: 'foreignId' },
        ]);
    });

    it.each(['homm', 'wfrp'])(
        'adds nothing the second time: homm to %s',
        (system) => {
            const pack = source({
                mechanics: [mechanic('a', [change('fear'), change('rage')])],
                scales: [
                    scale('fear', {
                        thresholds: [
                            {
                                id: 't',
                                name: 'High',
                                when: 'atLeast',
                                value: 3,
                                effects: [floor('rage')],
                            },
                        ],
                    }),
                    scale('rage'),
                ],
                conditions: [],
            });

            const start = rulesWith(
                { scales: [scale('rage', { max: 7 })] },
                parseRules({ system: { key: system } })
            );

            const first = plan(pack, start);

            const second = plan(pack, apply(start, first));

            expect(patched(first).mechanics).toHaveLength(1);
            expect(second.patch).toBeNull();
        }
    );

    it('keeps the condition limit of the section', () => {
        const { custom } = sectionSchemas.conditions.shape;

        const list = (n: number) =>
            Array.from({ length: n }, (_, i) => condition(`c${i}`));

        expect(custom.safeParse(list(MAX_CONDITIONS)).success).toBe(true);
        expect(custom.safeParse(list(MAX_CONDITIONS + 1)).success).toBe(false);
    });

    it('goes there and back between two campaigns of one system', () => {
        const rules = rulesWith({
            mechanics: [mechanic('a', [change('fear')])],
            scales: [scale('fear')],
        });

        const there = apply(rulesWith(), plan(packOf(rules), rulesWith()));

        expect(plan(packOf(there), rules).patch).toBeNull();
    });
});

describe('planImport: a base without custom conditions', () => {
    const wfrp = parseRules({ system: { key: 'wfrp' } });

    const stored: Ruleset = {
        ...wfrp,
        conditions: {
            ...wfrp.conditions,
            custom: [condition('tired', { name: 'OLD' })],
        },
    };

    const applies = {
        kind: 'applyCondition',
        condition: 'custom:tired',
        duration: { rounds: 1 },
    };

    const pack = () =>
        packOf(
            rulesWith({
                mechanics: [mechanic('m', [applies])],
                conditions: [condition('tired')],
            })
        );

    it('neither adds nor overwrites a condition', () => {
        const result = plan(pack(), stored, { 'condition:0': 'take' });

        expect(entry(result, 'condition:0')).toMatchObject({
            choice: 'skip',
            problems: [{ code: 'conditionOutside', names: ['Condition tired'] }],
        });
        expect(entry(result, 'mechanic:0')?.problems[0]?.code).toBe(
            'refMissing'
        );
        expect(result.patch).toBeNull();
    });
});

describe('planImport: one free slot and scales that need each other', () => {
    const own = rulesWith({
        scales: Array.from({ length: 7 }, (_, i) => scale(`own${i}`)),
    });

    const needs = (id: string) => ({
        thresholds: [
            {
                id: 't',
                name: 't',
                when: 'atLeast',
                value: 1,
                effects: [floor(id)],
            },
        ],
    });

    const run = (scales: ReturnType<typeof scale>[], on: string[]) =>
        plan(
            packOf(
                rulesWith({
                    scales,
                    mechanics: on.map((id) =>
                        mechanic(`on-${id}`, [change(id)])
                    ),
                })
            ),
            own
        );

    const choices = (result: ImportPlan) =>
        Object.fromEntries(result.entries.map((e) => [e.name, e.choice]));

    it('gives the slot to the scale the other one needs', () => {
        const result = run(
            [scale('a', needs('b')), scale('b')],
            ['a', 'b']
        );

        expect(choices(result)).toEqual({
            'Scale a': 'skip',
            'Scale b': 'take',
            'Mechanic on-a': 'skip',
            'Mechanic on-b': 'take',
        });
        expect(patched(result).scales.at(-1)?.id).toBe('b');
    });

    it('adds neither of two that name each other', () => {
        const result = run(
            [scale('a', needs('b')), scale('b', needs('a'))],
            ['a']
        );

        expect(result.patch).toBeNull();
    });
});

describe('planImport: content refs and foreign conditions', () => {
    const summon = (unitId: string, refs?: RulesPack['refs']): RulesPack => {
        const pack = packOf(
            rulesWith({
                mechanics: [mechanic('a', [{ kind: 'summon', unitId: 'ref:0' }])],
            })
        );

        return {
            ...pack,
            refs,
            mechanics: JSON.parse(
                JSON.stringify(pack.mechanics).replace('ref:0', unitId)
            ) as RulesPack['mechanics'],
        };
    };

    const unit = { id: 'ref:0' as const, kind: 'units' as const, name: 'Wolf' };

    const found = new Map([['ref:0', ['row']]]);

    const codes = (pack: RulesPack) =>
        entry(plan(pack, rulesWith(), {}, found), 'mechanic:0')?.problems.map(
            (p) => p.code
        );

    it.each([
        ['a plain id', summon('wolf'), ['foreignId']],
        ['a spell as a creature', summon('ref:0', [{ ...unit, kind: 'spells' }]), ['refMissing']],
        ['a repeated ref', summon('ref:0', [unit, unit]), ['refTwice']],
        ['an unlisted ref', summon('ref:1'), ['refMissing']],
        ['a ref', summon('ref:0', [unit]), []],
    ])('%s', (_, pack, expected) => {
        expect(codes(pack)).toEqual(expected);
    });

    it('warns about a condition the rules lack outside apply and immunity', () => {
        const pack = packOf(
            rulesWith({
                mechanics: [
                    mechanic('a', note(), {
                        ability: {
                            id: 'a',
                            name: 'a',
                            trigger: { event: 'turnStart' },
                            condition: {
                                type: 'targetHasCondition',
                                condition: 'poisoned',
                            },
                            effects: note(),
                        },
                    }),
                ],
            })
        );

        const result = plan(pack, parseRules({ system: { key: 'wfrp' } }));

        expect(entry(result, 'mechanic:0')?.warnings).toContainEqual({
            code: 'conditionOutside',
            names: ['poisoned'],
        });
        expect(entry(result, 'mechanic:0')?.choice).toBe('take');
    });
});
