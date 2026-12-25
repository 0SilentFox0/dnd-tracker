import {
    escapeRe,
    readSource,
    sourceFiles,
    stripComments,
} from './system-ratchet-files';
import { isLiteralAllowed, literalTokens } from './system-ratchet-literals';

import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';

export type CountsByModule = Record<string, Record<string, number>>;

/** `{ token: { file: what the word means there } }`: uses that are not the rule of the system */
const HOMONYMS: Record<string, Record<string, string>> = {
    d20: {
        'app/(app)/not-found.tsx': 'drawing of the die, not the check',
        'components/common/illustrations/BrokenD20.tsx': 'drawing of the die, not the check',
        'components/common/illustrations/index.ts': 'drawing of the die, not the check',
        'components/common/states/CrashState.tsx': 'drawing of the die, not the check',
        'components/common/states/QueryState.tsx': 'drawing of the die, not the check',
        'components/dice-style/PresetSwatch.tsx': 'drawing of the die, not the check',
        'components/dice/preset-render.ts': 'drawing of the die, not the check',
        'components/fx/animations/miss-label.ts': 'part of a colour code',
    },
    pact: {
        'scripts/templates/systems/wfrp/spells.ts': 'name of a Grim spell list',
    },
    fate: {
        'lib/utils/characters/generate/backstory.en.ts': 'plain word of a story',
        'lib/server/demo/seed/ranger.ts': 'Boon of Fate feat',
    },
    wound: {
        'components/fx/animations/sunbeam.ts': 'burn marks of the animation',
        'lib/constants/import-aliases/kinds/spells.ts': 'Cure Wounds spell',
    },
};

// A path to a system is what the import ratchet counts, not a use of its rules.
const SYSTEM_PATH = /(?:@\/)?\bsystems\/[\w./-]*/g;

// Split camelCase before matching so 'fateMax' yields 'fate max'; the word bounds then reject 'fatal'.
const vocabWords = (code: string) =>
    code
        .replace(SYSTEM_PATH, '')
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
        .toLowerCase();

/** `subclass` is also written `subClass` and `sub-class` */
const wordsOf = (token: string): string[] =>
    token.replace(/^(sub|multi)(?=[a-z])/, '$1 ').split(' ');

const pluralRe = (word: string): string => {
    if (/[^aeiou]y$/.test(word))
        return `${escapeRe(word.slice(0, -1))}(?:y|ies)`;

    return `${escapeRe(word)}${/(?:s|x|z|ch|sh)$/.test(word) ? '(?:es)?' : 's?'}`;
};

const tokenRe = (token: string): RegExp => {
    const words = wordsOf(token);

    const last = words.length - 1;

    return new RegExp(
        `(?<![a-z])${words
            .map((w, i) => (i === last ? pluralRe(w) : escapeRe(w)))
            .join('(?:[ _-]|\\??\\.)?')}(?![a-z])`,
        'g'
    );
};

export function countVocab(
    src: string,
    tokens: readonly string[],
    file?: string
): number {
    const text = vocabWords(stripComments(src, file));

    return tokens.reduce(
        (n, t) => n + (text.match(tokenRe(t))?.length ?? 0),
        0
    );
}

export const NEUTRAL_VOCAB_FILE = 'ratchets/neutral-vocab.json';

/** Words of a mechanic or a stored column that another system may have: `{ word: reason }`, not counted */
export const readNeutralVocab = (): Record<string, string> =>
    JSON.parse(readSource(NEUTRAL_VOCAB_FILE));

export const vocabTokensOf = (): Record<string, readonly string[]> =>
    Object.fromEntries(
        (SYSTEM_META as readonly SystemMeta[]).flatMap((m) =>
            m.vocabTokens?.length ? [[m.module, m.vocabTokens]] : []
        )
    );

const tokensIn = (file: string, tokens: readonly string[]) =>
    tokens.filter((t) => !HOMONYMS[t]?.[file]);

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
                                countVocab(
                                    text,
                                    tokensIn(file, tokens),
                                    file
                                ),
                            ] as const
                    )
                    .filter(([, n]) => n > 0)
            ),
        ])
    );
};

export const staleHomonyms = (): string[] => {
    const scanned = new Set(sourceFiles());

    return Object.entries(HOMONYMS).flatMap(([token, files]) =>
        Object.keys(files)
            .filter(
                (file) =>
                    !scanned.has(file) ||
                    countVocab(readSource(file), [token], file) === 0
            )
            .map((file) => `${token}: ${file}`)
    );
};

/** A neutral phrase that holds a counted word (or the reverse) would blur what the number measures */
export const vocabOverlaps = (
    neutral: readonly string[],
    counted: readonly string[]
): string[] =>
    neutral.flatMap((word) =>
        counted
            .filter((t) => countVocab(word, [t]) || countVocab(t, [word]))
            .map((t) => `${word} / ${t}`)
    );

export const unusedNeutral = (words: readonly string[]): string[] => {
    const literals = literalTokens();

    const texts = sourceFiles()
        .filter((file) => !isLiteralAllowed(file, literals))
        .map((file) => [file, readSource(file)] as const);

    return words.filter((word) =>
        texts.every(([file, text]) => countVocab(text, [word], file) === 0)
    );
};
