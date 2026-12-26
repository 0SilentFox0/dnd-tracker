import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/i18n/locale/request-locale', () => ({ getRequestLocale: vi.fn() }));

import { buildBackstoryPrompt } from '../generate-backstory';

const data = {
    name: 'Ash',
    race: 'Elves',
    archetype: 'mage' as const,
    class: 'Mage',
};

const homm = { system: { key: 'homm' } };

describe('buildBackstoryPrompt', () => {
    it.each([
        [
            'homm',
            'You help a player of a D&D campaign set in the world of Heroes of Might and Magic V.',
        ],
        [
            'dnd5e',
            'You help a player of a D&D 5e campaign in a classic heroic fantasy world.',
        ],
        [
            'wfrp',
            'You help a player of a grim dark fantasy tabletop campaign, set in a muddy late-medieval world of plague, superstition, hidden cults and ordinary people in over their heads.',
        ],
    ])('names the world of the %s campaign', (key, line) => {
        expect(
            buildBackstoryPrompt(data, 'en', { system: { key } }).split('\n')[0]
        ).toBe(line);
    });

    it("asks for the author's language and keeps the archetype key", () => {
        expect(buildBackstoryPrompt(data, 'en', homm)).toContain('Write in English');
        expect(buildBackstoryPrompt(data, 'uk', homm)).toContain(
            'Write in Ukrainian'
        );
        expect(buildBackstoryPrompt(data, 'en', homm)).toContain('archetype "mage"');
    });

    it('is free of Cyrillic', () => {
        expect(
            buildBackstoryPrompt({ ...data, background: 'draft' }, 'uk', homm)
        ).not.toMatch(/\p{Script=Cyrillic}/u);
    });
});
