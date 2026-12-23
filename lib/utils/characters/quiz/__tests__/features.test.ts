import { describe, expect, it } from 'vitest';

import { heroFeatures } from '../features';

describe('heroFeatures', () => {
    it('alternates sources and takes only first-level class features', () => {
        const list = heroFeatures({
            race: { abilities: [{ name: 'R1' }, { name: 'R2' }] },
            cls: {
                features: [
                    { level: 1, abilities: [{ name: 'C1', description: 'x' }] },
                    { level: 2, abilities: [{ name: 'C2' }] },
                ],
            },
            feat: { name: 'F1', description: null },
        });

        expect(list.map((f) => f.title)).toEqual(['C1', 'R1', 'F1', 'R2']);
        expect(list[0].text).toBe('x');
    });

    it('shows the passive ability of a race that comes without abilities', () => {
        const list = heroFeatures({
            race: { passiveAbility: { name: 'Size', description: 'Small' } },
        });

        expect(list).toEqual([
            { id: 'race-0', title: 'Size', text: 'Small', source: 'race' },
        ]);
    });

    it('is empty without picks and skips unnamed abilities', () => {
        expect(heroFeatures({})).toEqual([]);
        expect(heroFeatures({ race: { abilities: [{}] } })).toEqual([]);
    });
});
