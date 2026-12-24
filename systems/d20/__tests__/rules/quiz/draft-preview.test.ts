import { describe, expect, it } from 'vitest';

import { buildDraftPreview } from '@/systems/d20/rules/quiz/draft-preview';
import type { DraftInput } from '@/types/characters';

describe('buildDraftPreview', () => {
    const draft = {
        name: 'Ann',
        race: 'Elf',
        class: 'Mage',
        background: 'Bio',
        strength: 16,
        dexterity: 14,
        constitution: 10,
        intelligence: 10,
        wisdom: 8,
        charisma: 10,
    } as DraftInput;

    it('maps the flat draft with mods', () => {
        const p = buildDraftPreview(draft);

        expect(p).toMatchObject({ name: 'Ann', race: 'Elf', className: 'Mage' });
        expect(p.scores).toHaveLength(6);

        const by = Object.fromEntries(p.scores.map((s) => [s.key, s]));

        expect(by.strength).toEqual({
            key: 'strength',
            labelKey: 'gameTerms.abilities.strength.short',
            value: 16,
            mod: 3,
        });
        expect(by.wisdom).toMatchObject({ value: 8, mod: -1 });
    });

    it('lets display values override name and scores', () => {
        const p = buildDraftPreview(draft, { name: 'Zed', strength: 18 });

        expect(p.name).toBe('Zed');
        expect(p.scores.find((s) => s.key === 'strength')).toMatchObject({
            value: 18,
            mod: 4,
        });
    });
});
