import { describe, expect, it } from 'vitest';

import { spellBrief, splitSpellDescription, unitBrief } from '../briefs';
import { languageProblems, loreShapeProblems } from '../check-batch';

const doc = (...blocks: object[]) => ({ type: 'doc', content: blocks });

const p = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });

const h = (level: number, text: string) => ({
    type: 'heading',
    attrs: { level },
    content: [{ type: 'text', text }],
});

describe('spell briefs', () => {
    it('reads classes from the SRD header and drops it from the body', () => {
        const description =
            'Level 1 Abjuration · Casting Time: Action · Classes: Warlock\n\nProtective frost surrounds you.';

        expect(splitSpellDescription(description).body).toBe('Protective frost surrounds you.');

        expect(
            spellBrief({ slug: 'a', name: 'A', level: 1, groupId: 'Abjuration', description, concentration: true })
        ).toBe('L1, Abjuration, classes: Warlock, concentration. Protective frost surrounds you.');
    });

    it('uses lists when there is no header', () => {
        expect(spellBrief({ slug: 'a', name: 'A', level: 2, lists: ['Cantrips'], description: 'Spark.' })).toBe(
            'L2, classes: Cantrips. Spark.'
        );
    });
});

describe('unit briefs', () => {
    it('uses the statblock line and attack names', () => {
        expect(
            unitBrief({
                slug: 'a',
                name: 'A',
                cr: 10,
                level: 10,
                attacks: [{ name: 'Tentacle' }],
                abilities: [
                    { id: 'statblock', description: 'Large Aberration, Lawful Evil\nSpeed: 10 ft.' },
                    { id: 'x', name: 'Amphibious' },
                ],
            })
        ).toBe('Large Aberration, Lawful Evil; CR 10; level 10; attacks: Tentacle; traits: Amphibious');
    });
});

describe('check-batch helpers', () => {
    it('accepts headings level 2 and paragraphs only', () => {
        expect(loreShapeProblems(doc(h(2, 'A'), p('x')))).toEqual([]);
        expect(loreShapeProblems(doc(h(3, 'A'), p('x')))).toHaveLength(1);
        expect(loreShapeProblems(doc(h(2, 'A')))).toEqual(['lore has no paragraphs']);
    });

    it('checks the language of each side', () => {
        const facts = { tags: ['tag'], fields: [], text: doc() };

        expect(languageProblems('en', doc(p('plain')), facts)).toEqual([]);
        expect(languageProblems('en', doc(p('привіт')), facts)).toEqual(['en contains Cyrillic']);
        expect(languageProblems('uk', doc(p('plain')), facts)).toContain('uk lore has no Cyrillic');
        expect(languageProblems('uk', doc(p('привіт')), { ...facts, tags: ['тег'] })).toEqual([]);
    });
});
