import { describe, expect, it } from 'vitest';

import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { isEffectInComposition } from '@/lib/utils/abilities/registry/effects/ownership';
import { SYSTEM_EFFECT_OWNERSHIP } from '@/lib/utils/abilities/registry/effects/system-rows';
import { mulberry32 } from '@/lib/utils/common/rng';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { WfrpTestModSchema } from '@/systems/wfrp/rules/ability-effects';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { selfTest } from '@/systems/wfrp/rules/percentile/psych-test';
import {
    COOL_REF,
    difficultyStepSl,
    FEAR_REF,
    testKeyMatches,
    wfrpTestBonus,
} from '@/systems/wfrp/rules/percentile/test-bonus';
import { WFRP_EFFECT_KINDS } from '@/systems/wfrp/rules/traits/kinds';
import type { BattleParticipant } from '@/types/battle';

const heroWith = (...effects: object[]): BattleParticipant => {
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

const mod = (test: string, rest: object = { sl: 1 }) => ({
    kind: 'wfrpTestMod',
    test,
    ...rest,
});

describe('testKeyMatches', () => {
    const lawLore = { skill: 'lore', spec: 'law', characteristic: 'int' } as const;

    it('skill key catches every spec, skill:spec only its own', () => {
        expect(testKeyMatches('lore', lawLore)).toBe(true);
        expect(testKeyMatches('lore:law', lawLore)).toBe(true);
        expect(testKeyMatches('lore:history', lawLore)).toBe(false);
    });

    it('characteristic catches the skill beneath it, groups by name', () => {
        expect(testKeyMatches('wp', COOL_REF)).toBe(true);
        expect(testKeyMatches('int', COOL_REF)).toBe(false);
        expect(
            testKeyMatches('magick', { ...COOL_REF, groups: ['magick'] })
        ).toBe(true);
        expect(testKeyMatches('magick', COOL_REF)).toBe(false);
    });
});

describe('wfrpTestBonus', () => {
    it('sums SL over three rank groups', () => {
        const p = heroWith(mod('lore'), mod('lore'), mod('lore'));

        const b = wfrpTestBonus([p], 'h', {
            skill: 'lore',
            spec: 'theology',
            characteristic: 'int',
        });

        expect(b.sl).toBe(3);
    });

    it('is zero without effects', () => {
        expect(wfrpTestBonus([heroWith()], 'h', COOL_REF)).toEqual({
            sl: 0,
            modes: { advantage: 0, disadvantage: 0 },
            difficultyStep: 0,
            unitsSl: false,
        });
    });

    it('magick group reaches casting and channelling, not Cool', () => {
        const p = heroWith(mod('magick'));

        const chan = { skill: 'channelling', characteristic: 'wp', groups: ['magick'] } as const;

        expect(wfrpTestBonus([p], 'h', chan).sl).toBe(1);
        expect(wfrpTestBonus([p], 'h', COOL_REF).sl).toBe(0);
    });
});

describe('difficultyStepSl', () => {
    it('one step easier from challenging equals average', () => {
        expect(difficultyStepSl('challenging', 1)).toBe(2);
    });

    it('clamps at the ends of the scale', () => {
        expect(difficultyStepSl('veryEasy', 2)).toBe(0);
        expect(difficultyStepSl('veryHard', -2)).toBe(0);
        expect(difficultyStepSl('hard', 5)).toBe(8);
    });
});

describe('selfTest with test mods', () => {
    const edition = editionOf(DEFAULT_RULES);

    it('advantage on cool rolls twice and reports the mode', () => {
        const p = heroWith(mod('cool', { advantage: 'advantage' }));

        let calls = 0;

        const rng = () => {
            calls += 1;

            return 0.5;
        };

        const { t } = selfTest(p, edition, rng, 40);

        expect(t.mode).toBe('advantage');
        expect(calls).toBe(1);
    });

    it('without a mod the result and rng usage are unchanged', () => {
        const plain = selfTest(heroWith(), edition, mulberry32(7), 40, 33);

        const boosted = selfTest(
            heroWith(mod('cool')),
            edition,
            mulberry32(7),
            40,
            33
        );

        expect(plain.t.sl).toBe(boosted.t.sl - 1);
        expect(plain.t.mode).toBe('normal');
    });
});

describe('schema and registry', () => {
    it('requires at least one effect and a well-formed key', () => {
        expect(
            WfrpTestModSchema.safeParse({ kind: 'wfrpTestMod', test: 'lore' })
                .success
        ).toBe(false);
        expect(WfrpTestModSchema.safeParse(mod('Lore Law')).success).toBe(false);
        expect(WfrpTestModSchema.safeParse(mod('lore:law')).success).toBe(true);
    });

    it('is a wfrp kind', () => {
        expect(WFRP_EFFECT_KINDS).toContain('wfrpTestMod');
    });
});

describe('composition ownership', () => {
    const own = SYSTEM_EFFECT_OWNERSHIP;

    it('wfrpTestMod is picked only inside a wfrp composition', () => {
        const mod = { kind: 'wfrpTestMod' };

        expect(isEffectInComposition(mod, { base: 'd20', modules: [] }, own)).toBe(
            false
        );
        expect(
            isEffectInComposition(mod, { base: 'wfrp', modules: [] }, own)
        ).toBe(true);
        expect(
            isEffectInComposition(
                { kind: 'rollModifier' },
                { base: 'wfrp', modules: [] },
                own
            )
        ).toBe(false);
    });
});

describe('wfrpTestBonus auras (Distracting)', () => {
    const WS = { skill: 'melee', characteristic: 'ws' } as const;

    const map = { cols: 40, rows: 10, background: null, opacity: 0.3 };

    const aura = (id: string, x: number, side: 'enemy' | 'ally', rest: object = {}) => {
        const p = makeParticipant({ id, side: side === 'enemy' ? 'ENEMY' : 'ALLY' } as never);

        return {
            ...p,
            battleData: {
                ...p.battleData,
                position: { x, y: 5 },
                resolvedAbilities: [
                    resolved({
                        id: `d-${id}`,
                        trigger: { event: 'passive' },
                        effects: [
                            {
                                kind: 'wfrpTestMod',
                                test: '*',
                                sl: -2,
                                target: 'allEnemies',
                                rangeFt: 15,
                                ...rest,
                            },
                        ],
                    } as never),
                ],
            },
        };
    };

    const hero = (x: number) => {
        const p = makeParticipant({ id: 'h', side: 'ALLY' } as never);

        return { ...p, battleData: { ...p.battleData, position: { x, y: 5 } } };
    };

    const geo = { map, rules: DEFAULT_RULES };

    it('-2 SL on any test of an enemy in range, nothing beyond it', () => {
        const near = [hero(0), aura('d', 2, 'enemy')];

        expect(wfrpTestBonus(near, 'h', WS, geo).sl).toBe(-2);
        expect(wfrpTestBonus(near, 'h', COOL_REF, geo).sl).toBe(-2);
        expect(wfrpTestBonus([hero(0), aura('d', 9, 'enemy')], 'h', WS, geo).sl).toBe(0);
    });

    it('two sources do not stack and an ally is not affected', () => {
        const two = [hero(0), aura('d1', 1, 'enemy'), aura('d2', 2, 'enemy')];

        expect(wfrpTestBonus(two, 'h', WS, geo).sl).toBe(-2);

        const mixed = [hero(0), aura('d1', 1, 'ally')];

        expect(wfrpTestBonus(mixed, 'h', WS, geo).sl).toBe(0);
    });

    it('a ranged aura of another does not reach anyone without a map', () => {
        const near = [hero(0), aura('d', 2, 'enemy')];

        expect(wfrpTestBonus(near, 'h', WS).sl).toBe(0);
        expect(wfrpTestBonus(near, 'h', WS, { map: null, rules: DEFAULT_RULES }).sl).toBe(0);
    });

    it("'*' matches every test", () => {
        expect(testKeyMatches('*', WS)).toBe(true);
        expect(WfrpTestModSchema.safeParse(mod('*')).success).toBe(true);
    });
});

describe('situational wfrpTestMod (when)', () => {
    const steel = heroWith(
        mod('cool', { advantage: 'advantage', when: 'fear' })
    );

    it('a plain Cool test gets nothing', () => {
        expect(wfrpTestBonus([steel], 'h', COOL_REF).modes.advantage).toBe(0);
    });

    it('a fear test (group) gets the advantage', () => {
        expect(wfrpTestBonus([steel], 'h', FEAR_REF).modes.advantage).toBe(1);
    });

    it('a declared situation counts like a group', () => {
        expect(
            wfrpTestBonus([steel], 'h', { ...COOL_REF, situations: ['fear'] })
                .modes.advantage
        ).toBe(1);
        expect(
            wfrpTestBonus([steel], 'h', { ...COOL_REF, situations: ['crowd'] })
                .modes.advantage
        ).toBe(0);
    });

    it('selfTest with the fear ref rolls with advantage, without it normal', () => {
        const edition = editionOf(DEFAULT_RULES);

        expect(selfTest(steel, edition, mulberry32(1), 40).t.mode).toBe(
            'normal'
        );
        expect(
            selfTest(steel, edition, mulberry32(1), 40, undefined, FEAR_REF).t
                .mode
        ).toBe('advantage');
    });

    it('an effect without when behaves as before on every ref', () => {
        const plain = heroWith(mod('cool'), mod('magick', { sl: 2 }));

        expect(wfrpTestBonus([plain], 'h', COOL_REF).sl).toBe(1);
        expect(wfrpTestBonus([plain], 'h', FEAR_REF).sl).toBe(1);
        expect(
            wfrpTestBonus([plain], 'h', {
                ...COOL_REF,
                groups: ['magick'],
            }).sl
        ).toBe(3);
    });

    it('the schema accepts engine groups and rejects an unknown situation', () => {
        expect(
            WfrpTestModSchema.safeParse(mod('cool', { sl: 1, when: 'begging' }))
                .success
        ).toBe(true);
        expect(
            WfrpTestModSchema.safeParse(mod('cool', { sl: 1, when: 'nope' }))
                .success
        ).toBe(false);
    });
});
