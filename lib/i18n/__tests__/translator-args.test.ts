import { describe, expect, it } from 'vitest';

import { LOCALES, NAMESPACES } from '../config';
import { loadMessages } from '../messages';
import { collectKeyUses, repoSources } from '../test/translator-args';

import { MERGES } from '@/lib/utils/rules/systems/meta';

const uses = collectKeyUses(repoSources());

const mergedTarget = new Map(MERGES);

function resolves(tree: object, ns: string | null, key: string): boolean {
    if (ns === null)
        return ['', ...Object.keys(tree)].some((any) => resolves(tree, any, key));

    const [root, ...rest] = [ns, key].filter(Boolean).join('.').split('.');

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

    it('sees the helpers of the ability forms', () => {
        const read = uses.map((u) => `${u.helper}:${u.ns}.${u.key}`);

        expect(read).toContain('abilitySaveError:abilityEditor.save.errors');
        expect(read).toContain(
            'withAbilityErrors:abilityEditor.save.labelWithErrors'
        );
    });

    it.each(LOCALES)('%s: every literal key has a text', async (locale) => {
        const messages = await loadMessages(locale, NAMESPACES);

        const missing = uses
            .filter((u) => !resolves(messages, u.ns, u.key))
            .map((u) => `${[u.ns, u.key].filter(Boolean).join('.')} at ${u.at}`);

        expect([...new Set(missing)]).toEqual([]);
    });
});
