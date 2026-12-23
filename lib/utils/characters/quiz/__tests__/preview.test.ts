import { describe, expect, it } from 'vitest';

import { buildDraftPreview, buildHeroPreview } from '../preview';

import type { CharacterFormData, DraftInput } from '@/types/characters';

const form = (over: Partial<CharacterFormData['basicInfo']> = {}, scores = {}) =>
    ({
        basicInfo: {
            name: '',
            type: 'player',
            controlledBy: '',
            level: 1,
            class: '',
            race: '',
            ...over,
        },
        abilityScores: {
            strength: 10,
            dexterity: 10,
            constitution: 10,
            intelligence: 10,
            wisdom: 10,
            charisma: 10,
            primaryAbility: null,
            ...scores,
        },
    }) as unknown as CharacterFormData;

describe('buildHeroPreview', () => {
    it('computes modifiers from scores', () => {
        const p = buildHeroPreview(
            form({}, { strength: 16, dexterity: 14, wisdom: 10 }),
            { classNames: {} }
        );

        const by = Object.fromEntries(p.scores.map((s) => [s.key, s]));

        expect(by.strength).toMatchObject({ value: 16, mod: 3 });
        expect(by.dexterity).toMatchObject({ value: 14, mod: 2 });
        expect(by.wisdom).toMatchObject({ value: 10, mod: 0 });
    });

    it('keeps empty strings and six scores for an empty form', () => {
        const p = buildHeroPreview(form(), { classNames: {} });

        expect(p).toMatchObject({
            name: '',
            race: '',
            className: '',
            background: '',
        });
        expect(p.scores).toHaveLength(6);
    });

    it('resolves the class name by the first classId', () => {
        const p = buildHeroPreview(
            form({
                class: 'fallback',
                classes: [{ classId: 'c1', level: 1 }],
            } as never),
            { classNames: { c1: 'Wizard' } }
        );

        expect(p.className).toBe('Wizard');
    });

    it('falls back to basicInfo.class', () => {
        const p = buildHeroPreview(form({ class: 'Rogue' }), {
            classNames: {},
        });

        expect(p.className).toBe('Rogue');
    });
});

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

    it('maps the flat draft with className fallback and mods', () => {
        const p = buildDraftPreview(draft, {});

        expect(p).toMatchObject({ name: 'Ann', race: 'Elf', className: 'Mage' });
        expect(p.scores).toHaveLength(6);

        const by = Object.fromEntries(p.scores.map((s) => [s.key, s]));

        expect(by.strength).toMatchObject({ value: 16, mod: 3 });
        expect(by.wisdom).toMatchObject({ value: 8, mod: -1 });
        expect(buildDraftPreview(draft, { className: 'Wizard' }).className).toBe(
            'Wizard'
        );
    });

    it('lets display values override name and scores', () => {
        const p = buildDraftPreview(draft, {
            display: { name: 'Zed', strength: 18 },
        });

        expect(p.name).toBe('Zed');
        expect(p.scores.find((s) => s.key === 'strength')).toMatchObject({
            value: 18,
            mod: 4,
        });
    });
});
