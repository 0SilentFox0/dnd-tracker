import { describe, expect, it } from 'vitest';

import { LOCALES, NAMESPACES } from '../config';
import { collectKeyUses, repoSources } from '../test/translator-args';

import { loadMessages } from '@/lib/i18n/scopes/messages';
import { MERGES } from '@/lib/utils/rules/systems/meta';

const uses = collectKeyUses(repoSources());

const mergedTarget = new Map(MERGES);

const pathsOf = (node: unknown, path: string): string[] => [
    path,
    ...(typeof node === 'object' && node !== null
        ? Object.entries(node).flatMap(([k, v]) => pathsOf(v, `${path}.${k}`))
        : []),
];

const pathLists = new WeakMap<object, string>();

function matchesAny(tree: object, pattern: string): boolean {
    const list =
        pathLists.get(tree) ??
        Object.entries(tree)
            .flatMap(([ns, node]) => pathsOf(node, ns))
            .join('\n');

    pathLists.set(tree, list);

    const source = pattern
        .split('*')
        .map((s) => s.replace(/[.$]/g, '\\$&'))
        .join('.+');

    return new RegExp(`^${source}$`, 'm').test(list);
}

function resolves(tree: object, ns: string | null, key: string): boolean {
    if (ns === null)
        return ['', ...Object.keys(tree)].some((any) => resolves(tree, any, key));

    const [root, ...rest] = [ns, key].filter(Boolean).join('.').split('.');

    if (key.includes('*'))
        return matchesAny(
            tree,
            [mergedTarget.get(root) ?? root, ...rest].join('.')
        );

    let node: unknown = tree;

    for (const part of [mergedTarget.get(root) ?? root, ...rest])
        node = (node as Record<string, unknown> | undefined)?.[part];

    return node !== undefined;
}

describe('keys read through a passed or untyped `t`', () => {
    it('follows a `t` through arguments, props and other helpers', () => {
        const found = collectKeyUses([
            [
                'a.ts',
                `export const inner = (n: number, t: Translator) => t(n ? 'one' : 'two');
                 export function outer({ t }: { t: Translator }) { return inner(1, t); }`,
            ],
            [
                'b.tsx',
                `import { outer } from './a';
                 interface P { t: Translator }
                 function Row({ t }: P) { return t('row'); }
                 function Page() {
                     const tq = useTranslator('quests');
                     outer({ t: tq });
                     return <Row t={tq} />;
                 }
                 async function Server() {
                     const [n, t] = await Promise.all([load(), getTranslator(l, 'rest')]);
                     return <Row t={t} />;
                 }`,
            ],
        ]);

        expect(found.map((u) => `${u.helper}:${u.ns}.${u.key}`).sort()).toEqual([
            'Row:quests.row',
            'Row:rest.row',
            'inner:quests.one',
            'inner:quests.two',
        ]);
    });

    it('reads a template as a pattern', () => {
        const found = collectKeyUses([
            [
                'a.tsx',
                `function Page({ k }: { k: string }) {
                     const t = useTranslator();
                     return t(\`common.abilities.\${k}.label\`) + t(\`\${k}\`);
                 }`,
            ],
        ]);

        expect(found.map((u) => u.key)).toEqual(['common.abilities.*.label']);

        const tree = { common: { abilities: { wisdom: { label: 'Wis' } } } };

        expect(resolves(tree, '', 'common.abilities.*.label')).toBe(true);
        expect(resolves(tree, '', 'common.abilities.*.short')).toBe(false);
    });

    it('sees the helpers of the ability forms', () => {
        const read = uses.map((u) => `${u.helper}:${u.ns}.${u.key}`);

        expect(read).toContain('abilitySaveError:abilityEditor.save.errors');
        expect(read).toContain(
            'withAbilityErrors:abilityEditor.save.labelWithErrors'
        );
    });

    it.each(LOCALES)('%s: every literal key and template has a text', async (locale) => {
        const messages = await loadMessages(locale, NAMESPACES);

        const missing = uses
            .filter((u) => !resolves(messages, u.ns, u.key))
            .map((u) => `${[u.ns, u.key].filter(Boolean).join('.')} at ${u.at}`);

        expect([...new Set(missing)]).toEqual([]);
    });
});
