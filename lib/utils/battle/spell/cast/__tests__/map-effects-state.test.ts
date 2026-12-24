import { describe, expect, it } from 'vitest';

import { chosenSpellOnly, expandChosen, flatEffects } from '../effect-queries';

import type { SpellEffect } from '@/lib/utils/spells/model/schema';

const effects = [
    { kind: 'revealFog', radiusFeet: 30, rounds: 3, at: 'caster' },
    { kind: 'remoteSensor', rounds: 3, at: 'caster' },
    { kind: 'worldTravel', companions: 1 },
    {
        kind: 'chooseOne',
        options: [
            { kind: 'setWeather', weather: 'rain' },
            { kind: 'setWeather', weather: 'clear' },
        ],
    },
] as SpellEffect[];

describe('map effects stay out of the participant engine', () => {
    it('are not flattened into participant effects', () => {
        expect(flatEffects(effects)).toEqual([]);
        expect(expandChosen(effects, 1)).toEqual([]);
    });

    it('chosen spell-only keeps the picked setWeather option', () => {
        const out = chosenSpellOnly(effects, 1);

        expect(out.map((e) => e.kind)).toEqual([
            'revealFog',
            'remoteSensor',
            'worldTravel',
            'setWeather',
        ]);
        expect(out[3]).toMatchObject({ weather: 'clear' });
    });
});
