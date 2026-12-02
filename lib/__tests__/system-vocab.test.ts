import { describe, expect, it } from 'vitest';

import {
    countVocab,
    readVocabExempt,
    scanVocab,
    vocabTokens,
} from '@/scripts/shared/system-ratchet';

describe('system vocab ratchet', () => {
    const exempt = readVocabExempt();

    const found = scanVocab();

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

    it('reads tokens from the registered systems', () =>
        expect(vocabTokens()).toContain('fortune'));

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
});
