// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useStoryAppearance } from '../useStoryAppearance';

import type { AppearanceProfile } from '@/lib/utils/characters/story';
import type { SpeciesProfile } from '@/systems/wfrpcreation/rules';

const rng = () => 0.005;

const appearance: AppearanceProfile = {
    age: { base: 14, dice: 2 },
    heightCm: { base: 145, dice: 2 },
    eyes: ['blue', 'green'],
    hair: ['black', 'red'],
} satisfies NonNullable<SpeciesProfile['appearance']>;

describe('useStoryAppearance', () => {
    it('rolls numbers and translated colours', () => {
        const { result } = renderHook(() =>
            useStoryAppearance(appearance, rng)
        );

        const text = result.current!.text;

        expect(text('age')).toBe('16');
        expect(text('eyes')).toBe('heroColours.colours.blue');
        expect(text('hair')).toBe('heroColours.hairColours.black');
        expect(text('origin')).toBeUndefined();
    });

    it('is absent for a species without looks', () => {
        const { result } = renderHook(() => useStoryAppearance(undefined, rng));

        expect(result.current).toBeUndefined();
    });
});
