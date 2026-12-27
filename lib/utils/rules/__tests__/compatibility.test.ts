import { describe, expect, it } from 'vitest';

import { seedReadyMechanics } from '@/lib/utils/rules/mechanics/ready/seed';
import { seedReadyScales } from '@/lib/utils/rules/scales/ready/seed';
import {
    mergeRules,
    parseRules,
    RulesetPatchSchema,
    RulesetSchema,
} from '@/lib/utils/rules/schema';
import { defaultRulesFor } from '@/lib/utils/rules/section-registry';

const DEFAULT_RULES = defaultRulesFor({ key: 'homm' });

const SYS = { system: { key: 'homm' } };

/** A homm campaign stored without the section reads with the ready mechanic of its preset */
const SEEDED = seedReadyMechanics(SYS, seedReadyScales(SYS, DEFAULT_RULES));

describe('rules: сумісність збережених даних і patch', () => {
    it.each([null, undefined, [], 'invalid'])(
        'відновлює всю некоректну секцію %j, зберігаючи інші',
        (items) => {
            const rules = parseRules({
                ...SYS,
                items,
                heroScaling: { hpBaseLevels: 7, hpConCoefficient: 0.5 },
            });

            expect(rules.items).toEqual(DEFAULT_RULES.items);
            expect(rules.heroScaling).toEqual({
                ...DEFAULT_RULES.heroScaling,
                hpBaseLevels: 7,
                hpConCoefficient: 0.5,
            });
        }
    );

    it('невідоме вкладене поле ігнорується без скидання секції (по пунктах), невідоме верхнє поле ігнорується', () => {
        const rules = parseRules({
            ...SYS,
            items: { enabled: true, attunementLimit: 5, unknown: true },
            future: { enabled: true },
        });

        expect(rules).toEqual({
            ...SEEDED,
            items: { enabled: true, attunementLimit: 5 },
        });
        expect(
            RulesetSchema.safeParse({
                ...SYS,
                items: { enabled: true, unknown: true },
            }).success
        ).toBe(false);
    });

    it.each(['2014', '2024'] as const)(
        'disabled механіки зберігають параметри %s після parse і merge',
        (edition) => {
            const raw = {
                ...SYS,
                conditions: { enabled: false, exhaustion: edition },
                actions: {
                    enabled: false,
                    opportunityAttacks: false,
                    variant: edition,
                },
                concentration: { enabled: false, dcCap: 30 },
                items: { enabled: false, attunementLimit: 5 },
                encounters: { balance: 'fair', edition, autoXp: true },
            };

            const rules = parseRules(raw);

            expect(rules).toMatchObject({
                ...raw,
                actions: { enabled: false, variant: edition },
            });
            expect(rules.customMechanics.list).toContainEqual(
                expect.objectContaining({
                    ready: 'opportunity',
                    enabled: false,
                })
            );
            expect(
                mergeRules(
                    rules,
                    RulesetPatchSchema.parse({
                        heroScaling: { hpBaseLevels: 5 },
                    })
                )
            ).toEqual({
                ok: true,
                rules: {
                    ...rules,
                    heroScaling: { ...rules.heroScaling, hpBaseLevels: 5 },
                },
            });
        }
    );

    it('disabled механіки перевіряють параметри й повертають точний шлях помилки', () => {
        const raw = { items: { enabled: false, attunementLimit: 0 } };

        expect(parseRules({ ...SYS, ...raw }).items).toEqual(
            DEFAULT_RULES.items
        );

        const patch = RulesetPatchSchema.safeParse(raw);

        expect(patch.success).toBe(false);

        if (!patch.success)
            expect(patch.error.issues.map(({ path }) => path)).toEqual([
                ['items', 'attunementLimit'],
            ]);

        const merged = mergeRules(DEFAULT_RULES, raw);

        expect(merged.ok).toBe(false);

        if (!merged.ok)
            expect(merged.issues.map(({ path }) => path)).toEqual([
                ['items', 'attunementLimit'],
            ]);
    });

    it('порожні секції patch не отримують defaults і не змінюють поточні параметри', () => {
        const current = parseRules({
            ...SYS,
            heroScaling: { hpBaseLevels: 7 },
            items: { enabled: true, attunementLimit: 5 },
        });

        const patch = RulesetPatchSchema.parse({ heroScaling: {}, items: {} });

        expect(patch).toEqual({ heroScaling: {}, items: {} });
        expect(mergeRules(current, patch)).toEqual({
            ok: true,
            rules: current,
        });
    });

    it('явне undefined у полі patch використовує default, відсутнє поле зберігає поточне', () => {
        const current = parseRules({
            ...SYS,
            heroScaling: { hpBaseLevels: 7, hpConCoefficient: 0.5 },
        });

        const patch = RulesetPatchSchema.parse({
            heroScaling: { hpBaseLevels: undefined },
        });

        expect(mergeRules(current, patch)).toEqual({
            ok: true,
            rules: {
                ...current,
                heroScaling: { ...current.heroScaling, hpBaseLevels: 3 },
            },
        });
    });

    it('частковий patch перевіряє міжпольові обмеження після merge з точними шляхами', () => {
        const current = parseRules({
            ...SYS,
            initiative: { heroMin: 10, heroMax: 16 },
            criticals: { critOn: 3, fumbleOn: 1 },
        });

        const patch = RulesetPatchSchema.parse({
            initiative: { heroMin: 17 },
            criticals: { fumbleOn: 3 },
        });

        const merged = mergeRules(current, patch);

        expect(merged.ok).toBe(false);

        if (!merged.ok)
            expect(merged.issues).toEqual([
                {
                    code: 'custom',
                    message: 'rules.validation.criticalsOrder',
                    path: ['criticals'],
                },
                {
                    code: 'custom',
                    message: 'rules.validation.initiativeOrder',
                    path: ['initiative'],
                },
            ]);

        expect(current.initiative.heroMin).toBe(10);
        expect(current.criticals.fumbleOn).toBe(1);
    });

    it('patch відхиляє невідомі поля з точними шляхами', () => {
        const parsed = RulesetPatchSchema.safeParse({
            items: { unknown: true },
            future: {},
        });

        expect(parsed.success).toBe(false);

        if (!parsed.success)
            expect(
                parsed.error.issues.map(({ code, path }) => ({ code, path }))
            ).toEqual([
                { code: 'unrecognized_keys', path: ['items'] },
                { code: 'unrecognized_keys', path: [] },
            ]);
    });
});
