import { describe, expect, it } from 'vitest';

import { characterToFormData } from '@/lib/utils/characters/character-form';
import { rebaseFormData } from '@/lib/utils/characters/form/rebase';
import type { Character } from '@/types/characters';

const hero = (over: Partial<Character> = {}) =>
    characterToFormData({
        name: 'Greta',
        controlledBy: 'u1',
        race: 'human',
        knownSpells: ['bolt', 'light'],
        skills: { stealth: 'proficient' },
        characteristics: { ws: 30 },
        ...over,
    } as Partial<Character>);

describe('rebaseFormData', () => {
    it('keeps what the user typed and takes the moved characteristics', () => {
        const seed = hero();

        const current = {
            ...seed,
            characteristics: { ws: 99 },
            basicInfo: { ...seed.basicInfo, name: 'Greta II' },
        };

        const fresh = hero({
            alignment: 'neutral',
            characteristics: { ws: 35 },
        } as Partial<Character>);

        const next = rebaseFormData(seed, current, fresh);

        expect(next.basicInfo.name).toBe('Greta II');
        expect(next.basicInfo.alignment).toBe('neutral');
        expect(next.characteristics).toEqual({ ws: 35 });
        expect(next.systemBaseline).toEqual({ ws: 35 });
    });

    it('keeps a spell the player bought next to the spells the DM changed', () => {
        const seed = hero();

        const current = {
            ...seed,
            spellcasting: {
                ...seed.spellcasting,
                knownSpells: ['light', 'fear'],
            },
        };

        expect(
            rebaseFormData(
                seed,
                current,
                hero({ knownSpells: ['bolt', 'light', 'ward'] })
            ).spellcasting.knownSpells
        ).toEqual(['light', 'ward', 'fear']);
    });

    it('a key removed by the user stays removed', () => {
        const seed = hero();

        const current = {
            ...seed,
            skills: { ...seed.skills, skills: { arcana: 'proficient' } },
        } as typeof seed;

        expect(rebaseFormData(seed, current, hero()).skills.skills).toEqual({
            arcana: 'proficient',
        });
    });

    it('characteristics that did not move keep the edits', () => {
        const seed = hero();

        const current = { ...seed, characteristics: { ws: 40 } };

        expect(
            rebaseFormData(seed, current, hero({ name: 'Other' }))
        ).toMatchObject({
            characteristics: { ws: 40 },
            basicInfo: { name: 'Other' },
        });
    });
});
