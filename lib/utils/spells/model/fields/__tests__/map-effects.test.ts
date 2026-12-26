import { describe, expect, it } from 'vitest';

import {
    anyBattleMapEffectsOf,
    battleMapEffectsOf,
    castableOutOfCombat,
    worldTravelOf,
} from '@/lib/utils/spells/model/execution';
import { SpellDefinitionSchema } from '@/lib/utils/spells/model/schema';

const base = {
    dice: 0,
    cost: 'action',
    targeting: { kind: 'self' },
    resolution: { kind: 'auto' },
    raceModifiers: [],
};

const template = {
    kind: 'template',
    shape: 'circle',
    size: 5,
    side: 'all',
    maxTargets: 1,
};

const def = (
    effects: unknown[],
    over: Record<string, unknown> = {},
    executionMode?: string
) => SpellDefinitionSchema.safeParse({ ...base, executionMode, effects, ...over });

const fog = { kind: 'revealFog', radiusFeet: 30, rounds: 10, at: 'caster' };

const eye = { kind: 'remoteSensor', rounds: 600, at: 'caster' };

const tokens = { kind: 'showTokens', radiusFeet: 60, rounds: 10, at: 'caster' };

const weather = (w: string) => ({ kind: 'setWeather', weather: w });

const travel = { kind: 'worldTravel', companions: 8 };

describe('map effects schema', () => {
    it.each([fog, eye, tokens, weather('rain'), weather('clear'), travel])(
        'accepts %j in native and utility',
        (effect) => {
            expect(def([effect]).success).toBe(true);
            expect(def([effect], {}, 'utility').success).toBe(true);
        }
    );

    it('defaults the anchor to aim', () => {
        const r = def(
            [{ kind: 'revealFog', radiusFeet: 30, rounds: 3 }],
            { targeting: template }
        );

        expect(r.success && r.data.effects[0]).toMatchObject({ at: 'aim' });
    });

    it('rejects an aim anchor without a template', () => {
        const r = def([{ ...eye, at: 'aim' }]);

        expect(r.success).toBe(false);
        expect(JSON.stringify(r.error?.issues)).toContain(
            'spellEditor.validation.mapAnchor'
        );
    });

    it('accepts aim with a template and target with an enemy', () => {
        expect(def([{ ...eye, at: 'aim' }], { targeting: template }).success).toBe(true);
        expect(
            def([{ ...eye, at: 'target' }], { targeting: { kind: 'enemy' } }).success
        ).toBe(true);
        expect(def([{ ...eye, at: 'target' }]).success).toBe(false);
    });

    it('rejects radius out of bounds', () => {
        expect(def([{ ...fog, radiusFeet: 0 }]).success).toBe(false);
        expect(def([{ ...fog, radiusFeet: 605 }]).success).toBe(false);
    });

    it('accepts a formula in rounds and radius', () => {
        expect(
            def([{ ...fog, rounds: { formula: 'slotLevel * 10' }, radiusFeet: { formula: '5 * 6' } }])
                .success
        ).toBe(true);
    });

    it('allows setWeather options inside chooseOne', () => {
        expect(
            def([{ kind: 'chooseOne', options: [weather('rain'), weather('snow')] }])
                .success
        ).toBe(true);
    });

    it('keeps old rows without map effects valid', () => {
        expect(def([{ kind: 'askDm' }], {}, 'utility').success).toBe(true);
        expect(def([]).success).toBe(true);
    });
});

describe('map effect helpers', () => {
    const effects = [
        fog,
        travel,
        { kind: 'chooseOne', options: [weather('rain'), weather('snow')] },
    ] as never;

    it('battleMapEffectsOf takes the top level and the picked option', () => {
        expect(battleMapEffectsOf({ effects }).map((e) => e.kind)).toEqual([
            'revealFog',
        ]);
        expect(battleMapEffectsOf({ effects }, 1)).toEqual([
            fog,
            weather('snow'),
        ]);
    });

    it('worldTravelOf and castableOutOfCombat', () => {
        expect(worldTravelOf({ effects })).toEqual(travel);
        expect(
            castableOutOfCombat({ executionMode: 'native', spellEffects: [travel] })
        ).toBe(true);
        expect(
            castableOutOfCombat({ executionMode: 'native', spellEffects: [fog] })
        ).toBe(false);
        expect(castableOutOfCombat({ executionMode: 'utility' })).toBe(true);
    });
});

describe('anyBattleMapEffectsOf', () => {
    it('includes map effects from every chooseOne option', () => {
        const parsed = def([
            {
                kind: 'chooseOne',
                options: [
                    { kind: 'setWeather', weather: 'rain' },
                    { kind: 'setWeather', weather: 'clear' },
                ],
            },
        ]);

        expect(parsed.success).toBe(true);

        const effects = parsed.success ? parsed.data.effects : [];

        expect(battleMapEffectsOf({ effects })).toHaveLength(0);
        expect(anyBattleMapEffectsOf({ effects })).toHaveLength(2);
    });
});
