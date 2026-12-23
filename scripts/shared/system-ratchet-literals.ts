import {
    escapeRe,
    readSource,
    sourceFiles,
    SYSTEM_ROOTS,
} from './system-ratchet-files';

import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';
import { TEMPLATE_REGISTRY } from '@/lib/utils/templates/registry';

export interface LiteralTokens {
    substring: string[];
    literal: string[];
}

export const literalTokens = (): LiteralTokens => {
    const substring: string[] = [
        ...new Set<string>(
            (SYSTEM_META as readonly SystemMeta[]).flatMap(
                (m) => m.tokens ?? []
            )
        ),
    ];

    const keysAndModules = (SYSTEM_META as readonly SystemMeta[]).flatMap(
        (m) =>
            m.kind === 'addon'
                ? [...m.keys, m.module, ...(m.aliases ?? [])]
                : [...m.keys, m.module]
    );

    return {
        substring,
        literal: [
            ...new Set([
                ...keysAndModules.filter((t) => !substring.includes(t)),
                ...Object.keys(TEMPLATE_REGISTRY),
            ]),
        ],
    };
};

export const countLiterals = (
    rawText: string,
    tokens: LiteralTokens
): number => {
    const text = rawText
        .split('\n')
        .filter((l) => !l.includes('system-literal-ok'))
        .join('\n');

    const sub = tokens.substring.length
        ? (
              text.match(
                  new RegExp(tokens.substring.map(escapeRe).join('|'), 'gi')
              ) ?? []
          ).length
        : 0;

    const lit = tokens.literal.length
        ? (
              text.match(
                  new RegExp(
                      `["'\`](?:${tokens.literal.map(escapeRe).join('|')})["'\`]`,
                      'g'
                  )
              ) ?? []
          ).length
        : 0;

    return sub + lit;
};

/** Data and assets (sweep profiles, icon prompts, seeds, the SRD pipeline) name systems by design. */
const DATA_DIRS = [
    'scripts/sim/battle-sweep/profiles/',
    'scripts/assets/',
    'scripts/seed/',
    'scripts/srd/',
] as const;

export const isLiteralAllowed = (
    file: string,
    tokens: LiteralTokens
): boolean => {
    if (
        SYSTEM_ROOTS.includes(file) ||
        file === 'lib/utils/templates/registry.ts' ||
        file.startsWith('scripts/shared/system-ratchet') ||
        file === 'scripts/shared/systems-index.ts'
    )
        return true;

    if (DATA_DIRS.some((dir) => file.startsWith(dir))) return true;

    const owners = new Set([
        ...tokens.substring,
        ...tokens.literal,
        ...SYSTEM_META.map((m) => m.module),
    ]);

    const [a, b, c] = file.split('/');

    return (
        a === 'scripts' &&
        b === 'templates' &&
        (owners.has(c) || (c === 'systems' && owners.has(file.split('/')[3])))
    );
};

export const scanLiterals = (): Record<string, number> => {
    const tokens = literalTokens();

    const out: Record<string, number> = {};

    for (const file of sourceFiles()) {
        if (isLiteralAllowed(file, tokens)) continue;

        const count = countLiterals(
            readSource(file),
            tokens
        );

        if (count > 0) out[file] = count;
    }

    return out;
};

export const moduleIds = (): string[] =>
    (SYSTEM_META as readonly SystemMeta[])
        .filter((m) => m.kind === 'addon')
        .map((m) => m.module);

export const Q = '["\'`]';

export const moduleQueryPatterns = (ids: readonly string[]): RegExp[] => {
    if (ids.length === 0) return [];

    const alt = ids.map(escapeRe).join('|');

    return [
        new RegExp(
            `\\bmodules\\??\\.(?:includes|has|some|indexOf|find|filter)\\(\\s*${Q}(?:${alt})${Q}`,
            'g'
        ),
        new RegExp(`\\bext\\??\\.(?:${alt})\\b`, 'g'),
        new RegExp(`\\bext(?:\\?\\.)?\\[\\s*${Q}(?:${alt})${Q}\\s*\\]`, 'g'),
        new RegExp(
            `\\.(?:module|moduleId|addon)\\s*[!=]==\\s*${Q}(?:${alt})${Q}`,
            'g'
        ),
        new RegExp(
            `${Q}(?:${alt})${Q}\\s*[!=]==\\s*[\\w.]*\\.(?:module|moduleId|addon)\\b`,
            'g'
        ),
    ];
};

export const countModuleQueries = (
    text: string,
    ids: readonly string[]
): number =>
    moduleQueryPatterns(ids).reduce(
        (sum, re) => sum + (text.match(re) ?? []).length,
        0
    );

export const scanModuleQueries = (): Record<string, number> => {
    const tokens = literalTokens();

    const ids = moduleIds();

    const out: Record<string, number> = {};

    for (const file of sourceFiles()) {
        if (isLiteralAllowed(file, tokens)) continue;

        const count = countModuleQueries(
            readSource(file),
            ids
        );

        if (count > 0) out[file] = count;
    }

    return out;
};
