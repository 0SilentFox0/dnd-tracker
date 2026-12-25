import { describe, expect, it } from 'vitest';

import {
    countVocab,
    readNeutralVocab,
    readVocabExempt,
    scanVocab,
    staleHomonyms,
    unusedNeutral,
    vocabOverlaps,
    vocabTokensOf,
} from '@/scripts/shared/system-ratchet';

const flat = (byModule: Record<string, Record<string, number>>) =>
    Object.fromEntries(
        Object.entries(byModule).flatMap(([module, files]) =>
            Object.entries(files).map(([file, n]) => [`${module}: ${file}`, n])
        )
    );

describe('system vocab ratchet', () => {
    const recorded = readVocabExempt();

    const scanned = scanVocab();

    const exempt = flat(recorded);

    const found = flat(scanned);

    it('counts match the recorded numbers exactly', () => {
        const problems = [
            ...Object.entries(found)
                .filter(([file, n]) => n > (exempt[file] ?? 0))
                .map(
                    ([file, n]) =>
                        `new vocab: ${file} has ${n}, allowed ${exempt[file] ?? 0}`
                ),
            ...Object.entries(exempt)
                .filter(([file, max]) => (found[file] ?? 0) < max)
                .map(
                    ([file, max]) =>
                        `lower the entry: ${file} has ${found[file] ?? 0}, recorded ${max}`
                ),
        ];

        expect(problems).toEqual([]);
    });

    it('reads the tokens of each registered system', () => {
        expect(vocabTokensOf().wfrp).toContain('fortune');
        expect(vocabTokensOf().d20).toContain('pact');
    });

    it('counts each system on its own', () => {
        expect(Object.keys(scanned).sort()).toEqual(
            Object.keys(vocabTokensOf()).sort()
        );
        expect(Object.keys(recorded).sort()).toEqual(
            Object.keys(scanned).sort()
        );
    });

    it('every homonym file still has its word (drop the entry)', () =>
        expect(staleHomonyms()).toEqual([]));

    describe('neutral words', () => {
        const neutral = readNeutralVocab();

        const words = Object.keys(neutral);

        const counted = Object.values(vocabTokensOf()).flat();

        it('stand in one list only, also inside a phrase', () =>
            expect(vocabOverlaps(words, counted)).toEqual([]));

        it('does not take in a word that only 5e has', () =>
            expect(counted).toEqual(
                expect.arrayContaining([
                    'pact',
                    'hit dice',
                    'short rest',
                    'long rest',
                    'subclass',
                    'multiclass',
                    'exhaustion',
                    'cr',
                    'challenge rating',
                    'd20',
                    'proficiency',
                    'cantrip',
                    'arcane recovery',
                ])
            ));

        it('each has a reason of its own', () => {
            const reasons = Object.values(neutral);

            expect(reasons.filter((r) => r.trim().length < 20)).toEqual([]);
        });

        it('each still occurs in the core (drop the entry)', () =>
            expect(unusedNeutral(words)).toEqual([]));

        it('an overlap is seen', () =>
            expect(
                vocabOverlaps(['save proficiency'], ['proficiency'])
            ).toHaveLength(1));
    });

    it('does not count the path of a system', () => {
        expect(countVocab("import x from '@/systems/d20/rules'", ['d20'])).toBe(
            0
        );
        expect(countVocab('const d20Roll = 1', ['d20'])).toBe(1);
    });

    describe('countVocab', () => {
        const tokens = ['fortune', 'fate', 'career', 'channel'];

        it('splits camelCase', () =>
            expect(countVocab('const fateMax = 1', tokens)).toBe(1));

        it('matches snake_case', () =>
            expect(countVocab('fortune_kind', tokens)).toBe(1));

        it('rejects longer words', () =>
            expect(countVocab('const fatal = 1', tokens)).toBe(0));

        it('accepts a plural', () =>
            expect(countVocab('careers', tokens)).toBe(1));

        it('ignores comments', () =>
            expect(countVocab('// fortune\nconst a = 1', tokens)).toBe(0));

        it('counts string literals', () =>
            expect(countVocab("const k = 'channel'", tokens)).toBe(1));
    });

    describe('countVocab, words of several parts', () => {
        it.each([
            'const spellSlot = 1',
            'const spell_slot = 1',
            "const k = 'spell-slot'",
            "const k = 'spell slot'",
            'const SPELL_SLOT = 1',
            'type X = SpellSlots',
            'const spellslots = 1',
            'const restoreSpellSlotsNow = 1',
            'type X = DMSpellSlot',
            'hero.spell.slots',
            'hero.spell?.slots',
        ])('finds the phrase in %s', (src) =>
            expect(countVocab(src, ['spell slot'])).toBe(1)
        );

        it.each([
            'const spell = slot',
            'const spellSlotted = 1',
            'const misspellSlot = 1',
            'slotSpell(1)',
        ])('does not find it in %s', (src) =>
            expect(countVocab(src, ['spell slot'])).toBe(0)
        );
    });

    describe('countVocab, a prefix written apart', () => {
        it.each([
            ['subclass', 'subClass'],
            ['subclass', 'SubClassId'],
            ['subclass', "'sub-class'"],
            ['subclass', 'SUB_CLASSES'],
            ['multiclass', 'multiClass'],
            ['multiclass', "'multi-class'"],
        ])('finds %s in %s', (token, src) =>
            expect(countVocab(src, [token])).toBe(1)
        );

        it('does not take a class next to another word for a subclass', () =>
            expect(
                countVocab('const sub = 1, className = 2', ['subclass'])
            ).toBe(0));
    });

    describe('countVocab, code after a comment mark in a literal', () => {
        it.each([
            "const a = 'image/*';\nconst fate = 1;\n/* c */",
            '<input accept="image/*" />;\nconst fate = 1;\n/* c */',
            'const a = `x /* ${b} */ y`; const fate = 1;',
            'const re = /[/*]/; const fate = 1; /* c */',
            "const u = 'a // b'; const fate = 1;",
            "const a = <p>don't /* stop</p>; const fate = 1; /* c */",
        ])('sees fate in %s', (src) =>
            expect(countVocab(src, ['fate'])).toBe(1)
        );

        it.each([
            "const a = 'image/*'; // fate\nconst b = 1; /* fate */",
            'const a = `x ${/* fate */ b} y`;',
            '/** fate\n * fate */\nconst a = 1; //fate',
        ])('ignores the comments of %s', (src) =>
            expect(countVocab(src, ['fate'])).toBe(0)
        );

        it('reads a type assertion of a .ts file', () =>
            expect(
                countVocab(
                    "const a = <T>b; const c = '/*'; const fate = 1;",
                    ['fate'],
                    'a.ts'
                )
            ).toBe(1));
    });

    describe('countVocab, irregular plurals', () => {
        it.each([
            ['subclass', 'const subclasses = [], subclass = 1', 2],
            ['proficiency', 'skillProficiencies + proficiency', 2],
            ['challenge rating', 'const CHALLENGE_RATINGS = 1', 1],
            ['subclass', 'const subclassy = 1', 0],
            ['proficiency', 'const proficient = 1', 0],
        ])('%s in %s', (token, src, n) =>
            expect(countVocab(src, [token])).toBe(n)
        );
    });
});
