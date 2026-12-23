import { readSource, sourceFiles, stripComments } from './system-ratchet-files';
import { isLiteralAllowed, literalTokens } from './system-ratchet-literals';

import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';

// Split camelCase before matching so 'fateMax' yields 'fate max'; the word bounds then reject 'fatal'.
const vocabWords = (code: string) =>
    code.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();

export function countVocab(src: string, tokens: readonly string[]): number {
    const text = vocabWords(stripComments(src));

    return tokens.reduce(
        (n, t) =>
            n +
            (text.match(new RegExp(`(?<![a-z])${t}s?(?![a-z])`, 'g'))
                ?.length ?? 0),
        0
    );
}

export const vocabTokens = (): string[] => [
    ...new Set(
        (SYSTEM_META as readonly SystemMeta[]).flatMap(
            (m) => m.vocabTokens ?? []
        )
    ),
];

export const scanVocab = (): Record<string, number> => {
    const tokens = vocabTokens();

    const literals = literalTokens();

    const out: Record<string, number> = {};

    if (tokens.length === 0) return out;

    for (const file of sourceFiles()) {
        if (isLiteralAllowed(file, literals)) continue;

        const count = countVocab(
            readSource(file),
            tokens
        );

        if (count > 0) out[file] = count;
    }

    return out;
};
