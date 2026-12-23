import {
    escapeRe,
    readSource,
    sourceFiles,
    stripComments,
} from './system-ratchet-files';
import { isLiteralAllowed, literalTokens } from './system-ratchet-literals';

import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';

export type CountsByModule = Record<string, Record<string, number>>;

/** Files where a token names something else; `legendary` there is the item rarity every system shares */
const HOMONYMS: Record<string, readonly string[]> = {
    legendary: [
        'lib/constants/artifacts.ts',
        'lib/constants/import-aliases/index.ts',
        'lib/server/compendium-import/adapters/content/item.ts',
    ],
};

// Split camelCase before matching so 'fateMax' yields 'fate max'; the word bounds then reject 'fatal'.
const vocabWords = (code: string) =>
    code.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();

const pluralRe = (word: string): string => {
    if (/[^aeiou]y$/.test(word))
        return `${escapeRe(word.slice(0, -1))}(?:y|ies)`;

    return `${escapeRe(word)}${/(?:s|x|z|ch|sh)$/.test(word) ? '(?:es)?' : 's?'}`;
};

const tokenRe = (token: string): RegExp => {
    const words = token.split(' ');

    const last = words.length - 1;

    return new RegExp(
        `(?<![a-z])${words
            .map((w, i) => (i === last ? pluralRe(w) : escapeRe(w)))
            .join('[ _-]?')}(?![a-z])`,
        'g'
    );
};

export function countVocab(src: string, tokens: readonly string[]): number {
    const text = vocabWords(stripComments(src));

    return tokens.reduce(
        (n, t) => n + (text.match(tokenRe(t))?.length ?? 0),
        0
    );
}

export const vocabTokensOf = (): Record<string, readonly string[]> =>
    Object.fromEntries(
        (SYSTEM_META as readonly SystemMeta[]).flatMap((m) =>
            m.vocabTokens?.length ? [[m.module, m.vocabTokens]] : []
        )
    );

const tokensIn = (file: string, tokens: readonly string[]) =>
    tokens.filter((t) => !HOMONYMS[t]?.includes(file));

/** `{ module: { file: hits } }` of the rule words of each system in core code */
export const scanVocab = (): CountsByModule => {
    const literals = literalTokens();

    const texts = sourceFiles()
        .filter((file) => !isLiteralAllowed(file, literals))
        .map((file) => [file, readSource(file)] as const);

    return Object.fromEntries(
        Object.entries(vocabTokensOf()).map(([module, tokens]) => [
            module,
            Object.fromEntries(
                texts
                    .map(
                        ([file, text]) =>
                            [
                                file,
                                countVocab(text, tokensIn(file, tokens)),
                            ] as const
                    )
                    .filter(([, n]) => n > 0)
            ),
        ])
    );
};

export const staleHomonyms = (): string[] =>
    Object.entries(HOMONYMS).flatMap(([token, files]) =>
        files
            .filter(
                (file) =>
                    !sourceFiles().includes(file) ||
                    countVocab(readSource(file), [token]) === 0
            )
            .map((file) => `${token}: ${file}`)
    );
