import { describe, expect, it } from 'vitest';

import { DEFAULT_ADVANCEMENT_RULES } from '@/systems/wfrpcareers/rules/advancement/defaults';

import {
    mergeRules,
    parseRules,
    RulesetPatchSchema,
    RulesetSchema,
} from '@/lib/utils/rules/schema';
import { defaultRulesFor } from '@/lib/utils/rules/section-registry';

const SYS = { system: { key: 'wfrp' } };

describe('rules.advancement', () => {
    it('parse(system only) carries default advancement', () => {
        expect(RulesetSchema.parse(SYS).advancement).toEqual(
            DEFAULT_ADVANCEMENT_RULES
        );
        expect(defaultRulesFor({ key: 'wfrp' }).advancement).toEqual(
            DEFAULT_ADVANCEMENT_RULES
        );
        expect(parseRules(SYS).advancement).toEqual(DEFAULT_ADVANCEMENT_RULES);
    });

    it('rejects unknown keys', () => {
        expect(
            RulesetSchema.safeParse({ ...SYS, advancement: { extra: 1 } })
                .success
        ).toBe(false);
        expect(
            RulesetSchema.safeParse({
                ...SYS,
                advancement: { characteristic: { extra: 1 } },
            }).success
        ).toBe(false);
    });

    it('brackets must not decrease and max covers the last bracket', () => {
        const track = (
            brackets: { upTo: number; cost: number }[],
            max: number
        ) => ({ ...SYS, advancement: { characteristic: { brackets, max } } });

        expect(
            RulesetSchema.safeParse(
                track(
                    [
                        { upTo: 5, cost: 30 },
                        { upTo: 10, cost: 20 },
                    ],
                    10
                )
            ).success
        ).toBe(false);
        expect(
            RulesetSchema.safeParse(
                track(
                    [
                        { upTo: 5, cost: 20 },
                        { upTo: 5, cost: 30 },
                    ],
                    10
                )
            ).success
        ).toBe(false);
        expect(
            RulesetSchema.safeParse(track([{ upTo: 5, cost: 20 }], 4)).success
        ).toBe(false);
        expect(
            RulesetSchema.safeParse(
                track(
                    [
                        { upTo: 5, cost: 20 },
                        { upTo: 10, cost: 30 },
                    ],
                    10
                )
            ).success
        ).toBe(true);
    });

    it('patch merges the multiplier', () => {
        const patch = RulesetPatchSchema.parse({
            advancement: { talentCostMultiplier: 2 },
        });

        const merged = mergeRules(defaultRulesFor({ key: 'wfrp' }), patch);

        expect(merged.ok && merged.rules.advancement.talentCostMultiplier).toBe(
            2
        );
    });

    it('default carries career rules; old rules without career parse with the default', () => {
        expect(DEFAULT_ADVANCEMENT_RULES.career).toEqual({
            ticksRequired: [10, 12, 14],
            outOfCareerMultiplier: 2,
        });

        const { career: _career, ...old } = DEFAULT_ADVANCEMENT_RULES;

        expect(
            parseRules({ ...SYS, advancement: old }).advancement.career
        ).toEqual(DEFAULT_ADVANCEMENT_RULES.career);
    });

    it('rejects bad career rules', () => {
        const career = (c: unknown) =>
            RulesetSchema.safeParse({ ...SYS, advancement: { career: c } })
                .success;

        expect(
            career({ ticksRequired: [10, 12, 14], outOfCareerMultiplier: 0.5 })
        ).toBe(false);
        expect(
            career({ ticksRequired: [10, 12], outOfCareerMultiplier: 2 })
        ).toBe(false);
        expect(
            career({ ticksRequired: [10, 12, 14], outOfCareerMultiplier: 1 })
        ).toBe(true);
    });
});
