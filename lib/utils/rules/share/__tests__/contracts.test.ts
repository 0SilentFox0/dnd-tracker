import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import { READY_SCALES } from '@/lib/utils/rules/scales/ready/catalog';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { sectionSchemas } from '@/lib/utils/rules/section-shapes';
import { compositionProblems, tooDeep } from '@/lib/utils/rules/share/check';
import { isSameEntry } from '@/lib/utils/rules/share/compare';
import { PACK_LIMITS } from '@/lib/utils/rules/share/limits';
import { readEntry, RulesPackSchema } from '@/lib/utils/rules/share/pack';

const rules = DEFAULT_RULES as unknown as Ruleset;

const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const mechanic = (ability: object = {}) => ({
    id: 'm',
    name: 'Fatigue',
    enabled: false,
    appliesTo: 'all',
    ability: {
        id: 'm',
        name: 'Fatigue',
        trigger: { event: 'turnStart' },
        effects: [{ kind: 'note', text: 'x' }],
        ...ability,
    },
});

const read = (ability: object) => readEntry('mechanic', mechanic(ability));

describe('tooDeep', () => {
    it('takes 100 000 nested arrays without overflowing the stack', () => {
        let value: unknown = [];

        for (let i = 0; i < 100_000; i++) value = [value];

        expect(tooDeep(value, PACK_LIMITS.depth)).toBe(true);
        expect(readEntry('mechanic', value)).toEqual({
            ok: false,
            problem: { code: 'tooBig' },
        });
    });

    it('allows exactly the limit', () => {
        expect(tooDeep({ a: { b: 1 } }, 2)).toBe(false);
        expect(tooDeep({ a: { b: {} } }, 2)).toBe(true);
    });
});

describe('readEntry', () => {
    it('lists the fields the schema dropped, nested ones too', () => {
        const result = read({
            limits: { perRonud: 1 },
            effects: [
                {
                    kind: 'check',
                    dice: '1d20',
                    atLeast: 10,
                    success: [{ kind: 'extraTurn', extra: 1 }],
                },
            ],
        });

        expect(result).toMatchObject({ ok: true });
        expect(result.ok && [...result.unknown].sort()).toEqual([
            'ability.effects.0.success.0.extra',
            'ability.limits.perRonud',
        ]);
    });

    it('does not count a normalised value as dropped', () => {
        const result = readEntry('mechanic', {
            ...mechanic({ icon: '' }),
            name: '  Fatigue  ',
        });

        expect(result.ok && result.unknown).toEqual([]);
    });

    it.each(Object.entries(READY_MECHANICS))(
        'reads the ready mechanic %s whole',
        (_, ready) => {
            const result = readEntry('mechanic', json(ready.build(rules)));

            expect(result).toMatchObject({ ok: true, unknown: [] });
        }
    );

    it.each(Object.entries(READY_SCALES))(
        'reads the ready scale %s whole',
        (_, ready) => {
            const result = readEntry('scale', json(ready.build(3)));

            expect(result).toMatchObject({ ok: true, unknown: [] });
        }
    );

    it('keeps the prototype for a __proto__ key', () => {
        const raw = JSON.parse(
            JSON.stringify(mechanic()).replace(
                '"kind":"note"',
                '"__proto__":{"polluted":1},"kind":"note"'
            )
        ) as unknown;

        const result = readEntry('mechanic', raw);

        expect(result.ok && result.unknown).toEqual([
            'ability.effects.0.__proto__',
        ]);
        expect(
            result.ok &&
                Object.getPrototypeOf(
                    (result.value as { ability: { effects: object[] } }).ability
                        .effects[0]
                )
        ).toBe(Object.prototype);
        expect('polluted' in {}).toBe(false);
    });

    it.each([
        { effects: [{ kind: 'teleportHome' }] },
        { trigger: { event: 'moonrise' } },
        { effects: [{ kind: 'flag', flag: 'flies' }] },
        { condition: { type: 'isTuesday' } },
        {
            effects: [
                {
                    kind: 'check',
                    dice: '1d20',
                    atLeast: 2,
                    success: [{ kind: 'teleportHome' }],
                },
            ],
        },
    ])('says an unknown kind needs a newer version: %j', (ability) => {
        expect(read(ability)).toEqual({
            ok: false,
            problem: { code: 'newer' },
        });
    });

    it.each([
        { effects: [{ text: 'no kind' }] },
        { effects: [{ kind: 'note', text: '' }] },
    ])('says a broken entry is invalid: %j', (ability) => {
        expect(read(ability)).toMatchObject({
            ok: false,
            problem: { code: 'invalid' },
        });
    });

    it('refuses an entry over the size limit', () => {
        const long = { kind: 'note', text: 'x'.repeat(PACK_LIMITS.entryBytes) };

        expect(read({ effects: [long] })).toEqual({
            ok: false,
            problem: { code: 'tooBig' },
        });
    });
});

describe('RulesPackSchema', () => {
    const pack = {
        format: 'critnest.rules',
        v: 1,
        system: { key: 'd20', modules: [] },
        refs: [{ id: 'ref:1', kind: 'units', name: 'Wolf' }],
        mechanics: [],
        scales: [],
        conditions: [],
    };

    it('takes the envelope and nothing beside it', () => {
        expect(RulesPackSchema.safeParse(pack).success).toBe(true);

        for (const broken of [
            { ...pack, campaignId: 'c' },
            { ...pack, v: 2 },
            { ...pack, format: 'other' },
            { ...pack, scales: Array(100).fill({}) },
        ])
            expect(RulesPackSchema.safeParse(broken).success).toBe(false);
    });
});

describe('compositionProblems', () => {
    const problemsOf = (system: string, ability: object) => {
        const result = read(ability);

        if (!result.ok) throw new Error('not read');

        return compositionProblems(
            result.value as never,
            {
                ...rules,
                system: { key: system },
            } as Ruleset
        );
    };

    const bonus = {
        effects: [
            {
                kind: 'check',
                dice: '1d20',
                bonus: { formula: 'max(wis_mod, scale_x) + floor(sl / 2)' },
                atLeast: 10,
                success: [{ kind: 'extraTurn' }],
            },
        ],
    };

    it('warns about critical branches where there are no degrees', () => {
        const checked = problemsOf('d20', {
            effects: [
                {
                    kind: 'check',
                    dice: '1d20',
                    atLeast: 10,
                    success: [],
                    criticalFailure: [{ kind: 'extraTurn' }],
                },
            ],
        });

        expect(checked.problems).toEqual([]);
        expect(checked.warnings).toEqual([{ code: 'critBranches' }]);
    });

    it('warns about a variable only another system has', () => {
        expect(problemsOf('d20', bonus).warnings).toEqual([]);
        expect(problemsOf('wfrp', bonus).warnings).toEqual([
            { code: 'unknownVariables', names: ['wis_mod'] },
        ]);
    });

    it('names the module an effect needs and a foreign condition', () => {
        const ability = {
            trigger: { event: 'passive' },
            effects: [{ kind: 'flag', flag: 'dragFree' }],
        };

        expect(problemsOf('d20', ability).problems).toEqual([]);
        expect(problemsOf('wfrp', ability).problems).toEqual([
            { code: 'effectOutside', names: ['d20'] },
        ]);
        expect(
            problemsOf('wfrp', {
                effects: [
                    {
                        kind: 'applyCondition',
                        condition: 'prone',
                        duration: { rounds: 1 },
                        target: 'self',
                    },
                ],
            }).problems
        ).toEqual([{ code: 'conditionOutside', names: ['prone'] }]);
    });
});

describe('inBook', () => {
    it('leaves stored rules without it byte for byte the same', () => {
        const stored = { list: [mechanic()] };

        expect(
            JSON.stringify(sectionSchemas.customMechanics.parse(stored))
        ).toBe(JSON.stringify(stored));
    });

    it('keeps only false', () => {
        const hidden = readEntry('mechanic', {
            ...mechanic(),
            inBook: false,
        });

        expect(hidden.ok && hidden.value).toMatchObject({ inBook: false });
        expect(readEntry('mechanic', { ...mechanic(), inBook: true }).ok).toBe(
            false
        );
    });
});

describe('playerNote', () => {
    it('travels with the entry and does not make it another one', () => {
        const noted = readEntry('mechanic', {
            ...mechanic(),
            playerNote: 'Rest',
        });

        expect(noted.ok && noted.value).toMatchObject({ playerNote: 'Rest' });
        expect(
            isSameEntry(
                { ...mechanic(), playerNote: 'Rest' },
                { ...mechanic(), playerNote: 'Sleep' },
                60
            )
        ).toBe(true);
    });
});
