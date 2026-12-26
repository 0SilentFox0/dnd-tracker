import { describe, expect, it } from 'vitest';

import type { ExposureDegree } from '../constants';
import { planExposureTest } from '../exposure';

import { RulesetSchema } from '@/lib/utils/rules/schema';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const run = (
    degree: ExposureDegree,
    presetRoll: number,
    skill: 'endurance' | 'cool' = 'endurance'
) =>
    planExposureTest({
        characteristics: {
            ...DEFAULT_CHARACTERISTICS,
            base: { ...DEFAULT_CHARACTERISTICS.base, t: 60, wp: 60 },
        },
        degree,
        skill,
        rng: () => 0.5,
        presetRoll,
    });

const rollForSl = (sl: number) => (sl === 0 ? 60 : (6 - sl) * 10 + 1);

describe('planExposureTest', () => {
    it('Minor: 1 on failure, otherwise 0', () => {
        expect(run('minor', 99).points).toBe(1);
        expect(run('minor', rollForSl(0)).points).toBe(0);
        expect(run('minor', rollForSl(3)).points).toBe(0);
    });

    it('Moderate: 2 / 1 on SL 0 / 0 on SL 1+', () => {
        expect(run('moderate', 99).points).toBe(2);
        expect(run('moderate', rollForSl(0)).points).toBe(1);
        expect(run('moderate', rollForSl(1)).points).toBe(0);
    });

    it('Major: 3 / 2 on SL 0 / 1 on SL 1-3 / 0 on SL 4+', () => {
        expect(run('major', 99).points).toBe(3);
        expect(run('major', rollForSl(0)).points).toBe(2);
        expect(run('major', rollForSl(1)).points).toBe(1);
        expect(run('major', rollForSl(3)).points).toBe(1);
        expect(run('major', rollForSl(4)).points).toBe(0);
    });

    it('reports the test and uses Willpower for Cool', () => {
        const r = run('major', 99, 'cool');

        expect(r.test.roll).toBe(99);
        expect(r.test.target).toBe(60);
        expect(r.test.outcome).toBe('failure');
    });
});

describe('planExposureTest sheet effects', () => {
    const at = (
        effects: object[],
        presetRoll: number,
        preset: 'legacy' | 'canon5e' = 'legacy'
    ) =>
        planExposureTest({
            characteristics: {
                ...DEFAULT_CHARACTERISTICS,
                base: { ...DEFAULT_CHARACTERISTICS.base, t: 60 },
            },
            rules: RulesetSchema.parse({ ...WFRP_RULES, edition: { preset } }),
            degree: 'major',
            skill: 'endurance',
            rng: () => 0.5,
            presetRoll,
            effects: [{ abilityEffects: effects }] as never,
        });

    it('a corruption-group test mod adds SL to the test', () => {
        const mod = { kind: 'wfrpTestMod', test: 'corruption', sl: 2 };

        expect(at([], rollForSl(0)).test.sl).toBe(0);
        expect(at([mod], rollForSl(0)).test.sl).toBe(2);
    });

    it('[p132] in canon the SL left after the modifiers decides the test', () => {
        const mod = { kind: 'wfrpTestMod', test: 'corruption', sl: 2 };

        expect(at([], 71, 'canon5e').test).toMatchObject({
            sl: -1,
            outcome: 'failure',
        });
        expect(at([mod], 71, 'canon5e').test).toMatchObject({
            sl: 1,
            outcome: 'success',
        });
    });

    it('ignores other groups', () => {
        const mod = { kind: 'wfrpTestMod', test: 'resistMagic', sl: 2 };

        expect(at([mod], rollForSl(0)).test.sl).toBe(
            at([], rollForSl(0)).test.sl
        );
    });
});

describe('talent test mods', () => {
    const talent = (effect: object, extra: object = {}) => ({
        trigger: { event: 'passive' as const },
        effects: [effect] as never,
        ...extra,
    });

    const sl = (abilities: ReturnType<typeof talent>[]) =>
        planExposureTest({
            characteristics: {
                ...DEFAULT_CHARACTERISTICS,
                base: { ...DEFAULT_CHARACTERISTICS.base, t: 60 },
            },
            degree: 'major',
            skill: 'endurance',
            rng: () => 0.5,
            presetRoll: rollForSl(0),
            abilities,
        }).test.sl;

    const mod = { kind: 'wfrpTestMod', test: 'corruption', sl: 2 };

    it('adds the SL of a passive talent', () => {
        expect(sl([talent(mod)])).toBe(2);
    });

    it('leaves a conditional talent out', () => {
        expect(sl([talent(mod, { condition: { kind: 'any' } })])).toBe(0);
    });
});
