import { describe, expect, it } from 'vitest';

import { describeSpellOnly } from '@/lib/utils/abilities/registry/effects/spell-only/describe';

const run = (e: unknown) =>
    describeSpellOnly(
        e as Parameters<typeof describeSpellOnly>[0],
        () => [] as ReturnType<Parameters<typeof describeSpellOnly>[1]>
    )[0] as { key: string; params: Record<string, unknown> };

describe('map effects describe', () => {
    it('revealFog carries radius and rounds', () => {
        const r = run({ kind: 'revealFog', radiusFeet: 30, rounds: 10, at: 'aim' });

        expect(r.key).toBe('summary.spellOnly.revealFog');
        expect(r.params.radius).toBe(30);
    });

    it('remoteSensor carries move and falls back without a radius', () => {
        const r = run({
            kind: 'remoteSensor',
            rounds: 600,
            at: 'aim',
            move: { feet: 30, by: 'bonusAction' },
        });

        expect(r.params).toMatchObject({
            hasRadius: 'no',
            hasMove: 'yes',
            feet: 30,
            by: 'bonusAction',
        });
    });

    it('formula radius is shown as text', () => {
        const r = run({
            kind: 'showTokens',
            radiusFeet: { formula: 'FelB * 5' },
            rounds: 5,
            at: 'caster',
        });

        expect(r.params.radius).toBe('FelB * 5');
    });

    it('setWeather and worldTravel', () => {
        expect(run({ kind: 'setWeather', weather: 'clear' }).params.weather).toMatchObject({
            key: 'summary.spellOnly.weather.clear',
        });
        expect(run({ kind: 'worldTravel', companions: 3 }).params).toEqual({
            companions: 3,
        });
    });
});
