import { describe, expect, it } from 'vitest';

import { buildHeroPreview, heroPortrait } from '../preview';

import { defaultCharacterFormData } from '@/lib/utils/characters/form/defaults';

const { basicInfo } = defaultCharacterFormData;

describe('buildHeroPreview', () => {
    it('takes the texts of the form and the scores of the system as they are', () => {
        const scores = [{ key: 'body', labelKey: 'terms.body', value: 4 }];

        expect(
            buildHeroPreview(
                { ...basicInfo, name: 'Ann', race: 'Elf', class: 'Rogue' },
                scores
            )
        ).toEqual({
            name: 'Ann',
            race: 'Elf',
            className: 'Rogue',
            background: '',
            scores,
        });
    });

    it('has no scores when the system shows none', () => {
        expect(buildHeroPreview(basicInfo).scores).toEqual([]);
    });
});

describe('heroPortrait', () => {
    it('prefers the own photo over the race art', () => {
        expect(heroPortrait('https://x/a.webp', '/race.webp')).toBe(
            'https://x/a.webp'
        );
        expect(heroPortrait('', '/race.webp')).toBe('/race.webp');
        expect(heroPortrait('', null)).toBeUndefined();
    });
});
