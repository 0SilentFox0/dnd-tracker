import fs from 'node:fs';
import path from 'node:path';

import {
    escapeRe,
    readSource,
    ROOT,
    sourceFiles,
    stripComments,
} from './system-ratchet-files';
import { isLiteralAllowed, literalTokens, Q } from './system-ratchet-literals';

import {
    SYSTEM_META,
    type SystemMeta,
    systemNamespaces,
} from '@/lib/utils/rules/systems/meta';

export interface SurfaceExempt {
    code: Record<string, number>;
    schema: string[];
    messages: string[];
}

const MODULE_SCHEMA_DIR = 'prisma/schema/systems';

const schemaFiles = (): string[] => {
    const dir = path.join(ROOT, MODULE_SCHEMA_DIR);

    const own = fs.existsSync(dir)
        ? fs
              .readdirSync(dir)
              .filter((f) => f.endsWith('.prisma'))
              .sort()
              .map((f) => `${MODULE_SCHEMA_DIR}/${f}`)
        : [];

    return ['prisma/schema/core.prisma', ...own];
};

const SCHEMA_FILES = schemaFiles();

const MESSAGE_LOCALES = ['uk', 'en'] as const;

const words = (name: string): string[] =>
    name
        .replace(/([a-z\d])([A-Z])/g, '$1 $2')
        .toLowerCase()
        .split(/[\s_-]+/)
        .filter(Boolean);

/** Id, singular stem and aliases of every addon, deduplicated */
export const moduleNames = (meta: SystemMeta): string[] => {
    const base = [meta.module, ...(meta.aliases ?? [])];

    return [
        ...new Set(
            base.flatMap((n) => (n.endsWith('s') ? [n, n.slice(0, -1)] : [n]))
        ),
    ];
};

export const allModuleNames = (): string[] => [
    ...new Set(
        (SYSTEM_META as readonly SystemMeta[])
            .filter((m) => m.kind === 'addon')
            .flatMap(moduleNames)
    ),
];

const nameVariants = (names: readonly string[]): string[] => [
    ...new Set(
        names.flatMap((n) => {
            const w = words(n);

            return [w.join(''), w.join('-'), w.join('_')];
        })
    ),
];

const fragmentRe = (names: readonly string[]): RegExp | null =>
    names.length === 0
        ? null
        : new RegExp(
              nameVariants(names)
                  .sort((a, b) => b.length - a.length)
                  .map(escapeRe)
                  .join('|'),
              'gi'
          );

/** A lowercase fragment glued to a preceding letter ("flair") is not a hit; "skipMorale" is */
const fragmentHits = (text: string, re: RegExp | null): number => {
    if (!re) return 0;

    let n = 0;

    for (const m of text.matchAll(re)) {
        const prev = text[(m.index ?? 0) - 1] ?? '';

        const first = m[0][0];

        if (
            !/[a-z]/i.test(prev) ||
            (first === first.toUpperCase() && first !== first.toLowerCase())
        )
            n += 1;
    }

    return n;
};

export const countModuleSurface = (
    text: string,
    names: readonly string[],
    file?: string
): number => fragmentHits(stripComments(text, file), fragmentRe(names));

/** Prisma models that belong to a system, keyed by the delegate name; a model is seen once its system lists it in `contentTables` */
export const moduleModels = (
    metas: readonly SystemMeta[] = SYSTEM_META
): Record<string, string> =>
    Object.fromEntries(
        metas.flatMap((m) => [
            ...(m.contentTables ?? []).flatMap((t) => [
                [t.delegate, m.module],
                [`${t.delegate}Base`, m.module],
            ]),
            ...(m.detachRefs ?? [])
                .filter((r) => r.viaCharacter)
                .map((r) => [r.model, m.module]),
        ])
    );

export const countModuleModelAccess = (
    text: string,
    file = '',
    models: Record<string, string> = moduleModels()
): number => {
    const own = (model: string) => file.startsWith(`systems/${models[model]}/`);

    const names = Object.keys(models).filter((m) => !own(m));

    if (names.length === 0) return 0;

    const model = `(?:${names.join('|')})`;

    const access = new RegExp(
        `\\b(?:prisma|tx|db)\\s*[?!]?\\s*(?:\\.\\s*${model}\\b|\\.?\\s*\\[\\s*${Q}${model}${Q}\\s*\\])`,
        'g'
    );

    return stripComments(text, file || undefined).match(access)?.length ?? 0;
};

export const scanModuleSurface = (): Record<string, number> => {
    const tokens = literalTokens();

    const names = allModuleNames();

    const models = moduleModels();

    const out: Record<string, number> = {};

    for (const file of sourceFiles()) {
        if (isLiteralAllowed(file, tokens)) continue;

        const text = readSource(file);

        const count =
            countModuleSurface(text, names, file) +
            countModuleModelAccess(text, file, models);

        if (count > 0) out[file] = count;
    }

    return out;
};

const ownModuleNames = (file: string): Set<string> => {
    if (!file.startsWith(`${MODULE_SCHEMA_DIR}/`)) return new Set();

    const id = path.basename(file, '.prisma');

    return new Set(
        (SYSTEM_META as readonly SystemMeta[])
            .filter((m) => m.module === id)
            .flatMap(moduleNames)
    );
};

const scanSchemaText = (text: string, names: readonly string[]): string[] => {
    const re = fragmentRe(names);

    const hits: string[] = [];

    let model = '';

    for (const line of [...text.split('\n'), '}']) {
        if (line === '}') model = '';

        const open = /^model\s+(\w+)/.exec(line);

        if (open) {
            model = open[1];

            if (fragmentHits(model, re)) hits.push(`model ${model}`);

            continue;
        }

        const field = /^\s+(\w+)\s/.exec(line);

        if (model && field && fragmentHits(field[1], re))
            hits.push(`${model}.${field[1]}`);
    }

    return hits;
};

/** A string is schema text, an array is a list of files relative to the repo root; a system file may name its own module */
export const scanSchemaColumns = (
    input: string | readonly string[] = SCHEMA_FILES,
    names: readonly string[] = allModuleNames()
): string[] => {
    if (typeof input === 'string') return scanSchemaText(input, names).sort();

    return input
        .filter((f) => fs.existsSync(path.join(ROOT, f)))
        .flatMap((f) => {
            const own = ownModuleNames(f);

            return scanSchemaText(
                readSource(f),
                names.filter((n) => !own.has(n))
            );
        })
        .sort();
};

/** A module schema file may name only its own module (file name = module id) */
export const scanModuleSchemaFiles = (
    dir: string = MODULE_SCHEMA_DIR
): string[] => {
    const abs = path.join(ROOT, dir);

    if (!fs.existsSync(abs)) return [];

    const metas = (SYSTEM_META as readonly SystemMeta[]).filter(
        (m) => m.kind === 'addon'
    );

    return fs
        .readdirSync(abs)
        .filter((f) => f.endsWith('.prisma'))
        .flatMap((f) => {
            const id = f.replace(/\.prisma$/, '');

            const own = new Set(
                metas.filter((m) => m.module === id).flatMap(moduleNames)
            );

            const foreign = allModuleNames().filter((n) => !own.has(n));

            return scanSchemaColumns(
                fs.readFileSync(path.join(abs, f), 'utf8'),
                foreign
            ).map((hit) => `${f}: ${hit}`);
        })
        .sort();
};

const jsonKeyPaths = (value: unknown, prefix: string): string[] =>
    value && typeof value === 'object'
        ? Object.entries(value).flatMap(([k, v]) => [
              `${prefix}.${k}`,
              ...jsonKeyPaths(v, `${prefix}.${k}`),
          ])
        : [];

export const scanCoreMessageKeys = (
    names: readonly string[] = allModuleNames()
): string[] => {
    const re = fragmentRe(names);

    const owned = new Set(systemNamespaces());

    return MESSAGE_LOCALES.flatMap((locale) => {
        const dir = path.join(ROOT, 'messages', locale);

        return fs
            .readdirSync(dir)
            .filter((f) => f.endsWith('.json') && !owned.has(f.slice(0, -5)))
            .flatMap((f) => {
                const ns = f.slice(0, -5);

                const keys = jsonKeyPaths(
                    JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')),
                    ns
                ).filter((p) => !p.startsWith('gameTerms.module.'));

                return [ns, ...keys]
                    .filter((p) =>
                        fragmentHits(p.slice(p.lastIndexOf('.') + 1), re)
                    )
                    .map((p) => `${locale}:${p}`);
            });
    }).sort();
};
