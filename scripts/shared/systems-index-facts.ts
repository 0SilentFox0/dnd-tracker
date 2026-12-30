import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { CORE_CONTENT_KINDS } from '@/lib/constants/content/kinds';
import { CORE_NAMESPACES } from '@/lib/i18n/scopes/core-namespaces';
import { allSections } from '@/lib/utils/rules/section-registry';
import { i18nNamespaces } from '@/lib/utils/rules/systems/i18n-namespaces';
import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

const D20 = 'd20';

export const OPEN = '// <systems:generated>';

export const CLOSE = '// </systems:generated>';

const BLOCK_RE = new RegExp(`${OPEN}\\n[\\s\\S]*?${CLOSE}`);

export const upper = (id: string) => id.toUpperCase().replace(/[^A-Z0-9]/g, '_');

export const at = (id: string, rest = '') => `@/systems/${id}${rest}`;

export const metaLayer = (id: string) => `systems/${id}/meta.ts`;

async function loadMeta(root: string, id: string): Promise<SystemMeta> {
    const file = path.join(root, metaLayer(id));

    if (/^\s*import\s+(?!type\b)/m.test(fs.readFileSync(file, 'utf8')))
        throw new Error(
            `systems/${id}/meta.ts: only \`import type\` is allowed`
        );

    const mod = (await import(
        `${pathToFileURL(file).href}?stamp=${Math.trunc(fs.statSync(file).mtimeMs)}`
    )) as Record<string, SystemMeta | undefined>;

    const meta = mod[`${upper(id)}_META`];

    if (!meta)
        throw new Error(
            `systems/${id}/meta.ts: missing export ${upper(id)}_META`
        );

    return meta;
}

export async function contentKindsIn(
    root: string,
    ids: string[]
): Promise<string[]> {
    const kinds = new Set<string>(CORE_CONTENT_KINDS);

    for (const id of ids)
        for (const kind of (await loadMeta(root, id)).contentKinds ?? [])
            kinds.add(kind);

    const file = path.join(root, 'lib/constants/content/kinds.ts');

    // Kinds already in the generated block keep their place; new ones follow
    const kept = fs.existsSync(file)
        ? [
              ...(
                  BLOCK_RE.exec(fs.readFileSync(file, 'utf8'))?.[0] ?? ''
              ).matchAll(/'([\w-]+)',/g),
          ]
              .map((m) => m[1])
              .filter((k) => kinds.has(k))
        : [];

    return [...kept, ...[...kinds].filter((k) => !kept.includes(k))];
}

export async function d20PresetsIn(
    root: string,
    ids: string[]
): Promise<string[]> {
    const presets: string[] = [];

    for (const id of ids) {
        const meta = await loadMeta(root, id);

        if (meta.kind === 'preset' && meta.preset?.base === D20)
            presets.push(id);
    }

    return [D20, ...presets];
}

export const mechanicSections = (): string[] =>
    Object.entries(allSections())
        .filter(([, section]) => section.mechanic)
        .map(([name]) => name);

export async function namespacesIn(
    root: string,
    ids: string[]
): Promise<string[]> {
    const found = new Set<string>();

    for (const id of ids) {
        const meta = await loadMeta(root, id);

        for (const ns of i18nNamespaces(meta.i18n ?? {})) {
            if ((CORE_NAMESPACES as readonly string[]).includes(ns))
                throw new Error(
                    `systems/${id}/meta.ts: i18n namespace "${ns}" duplicates a core namespace`
                );

            found.add(ns);
        }
    }

    return [...found].sort();
}
