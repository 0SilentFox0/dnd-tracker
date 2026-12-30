import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import {
    ROOT_SPECS,
    syncSystemsIndex,
    systemIdsIn,
} from '@/scripts/shared/systems-index';

const REAL_ROOT = path.resolve(__dirname, '../..');

const OPEN = '// <systems:generated>';

const CLOSE = '// </systems:generated>';

const tmpDirs: string[] = [];

const write = (root: string, rel: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
};

const fixture = (ids: string[]) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'systems-index-'));

    tmpDirs.push(root);

    for (const spec of ROOT_SPECS)
        write(
            root,
            spec.file,
            spec.blocks.map(() => `${OPEN}\n${CLOSE}\n`).join('\n')
        );

    for (const id of ids)
        write(
            root,
            `systems/${id}/meta.ts`,
            `export const ${id.toUpperCase()}_META = {};\n`
        );

    return root;
};

afterEach(() => {
    for (const dir of tmpDirs.splice(0))
        fs.rmSync(dir, { recursive: true, force: true });
});

describe('systems index', () => {
    it('the real tree is up to date (--check exits 0)', async () => {
        expect((await syncSystemsIndex(REAL_ROOT, 'check')).stale).toEqual([]);
    });

    it('emits entries in alphabetical id order, only for existing layers', async () => {
        const root = fixture(['zeta', 'alpha']);

        write(
            root,
            'systems/alpha/index.ts',
            'export const ALPHA_MODULE = 1;\n'
        );

        await syncSystemsIndex(root);

        const meta = fs.readFileSync(
            path.join(root, 'lib/utils/rules/systems/meta.ts'),
            'utf8'
        );

        expect(meta.indexOf('ALPHA_META')).toBeLessThan(
            meta.indexOf('ZETA_META')
        );

        const registry = fs.readFileSync(
            path.join(root, 'lib/utils/rules/systems/registry.ts'),
            'utf8'
        );

        expect(registry).toContain(
            'import { ALPHA_MODULE } from "@/systems/alpha";'
        );
        expect(registry).toContain('alpha: ALPHA_MODULE,');
        expect(registry).not.toContain('ZETA_MODULE');
    });

    it('two full systems (wfrp + d6pool) keep the same order in every block of every root', async () => {
        const root = fixture(['wfrp', 'd6pool']);

        for (const id of ['wfrp', 'd6pool']) {
            const exportsByLayer = new Map<string, Set<string>>();

            for (const block of ROOT_SPECS.flatMap((spec) => spec.blocks)) {
                const layer = block.layer(id);

                exportsByLayer.set(
                    layer,
                    (
                        exportsByLayer.get(layer) ??
                        new Set([`${id.toUpperCase()}_MODULE`])
                    ).add(block.name?.(id) ?? `${id.toUpperCase()}_MODULE`)
                );
            }

            for (const [layer, names] of exportsByLayer)
                write(
                    root,
                    layer,
                    [...names]
                        .map((name) => `export const ${name} = 1;\n`)
                        .join('')
                );
        }

        for (const id of ['wfrp', 'd6pool'])
            write(
                root,
                `systems/${id}/meta.ts`,
                `export const ${id.toUpperCase()}_META = {};\n`
            );

        await syncSystemsIndex(root);

        const perId = (file: string) =>
            file !== 'global.d.ts' &&
            file !== 'lib/constants/content/kinds.ts' &&
            !ROOT_SPECS.find((s) => s.file === file)?.derived;

        for (const spec of ROOT_SPECS.filter((s) => perId(s.file))) {
            const text = fs.readFileSync(path.join(root, spec.file), 'utf8');

            expect(text.indexOf('D6POOL'), spec.file).toBeGreaterThan(-1);
            expect(text.indexOf('D6POOL'), spec.file).toBeLessThan(
                text.indexOf('WFRP')
            );
            expect(text.lastIndexOf('d6pool'), spec.file).toBeLessThan(
                text.lastIndexOf('wfrp')
            );
        }

        expect((await syncSystemsIndex(root, 'check')).stale).toEqual([]);
    });

    it('the lazy loader map lists a ui import only for ids with a ui layer', async () => {
        const root = fixture(['alpha', 'beta']);

        write(
            root,
            'systems/alpha/index.ts',
            'export const ALPHA_MODULE = 1;\n'
        );
        write(
            root,
            'systems/alpha/ui/index.ts',
            'export const ALPHA_MODULE_UI = 1;\n'
        );
        write(root, 'systems/beta/index.ts', 'export const BETA_MODULE = 1;\n');

        await syncSystemsIndex(root);

        const install = fs
            .readFileSync(
                path.join(root, 'components/systems/install.ts'),
                'utf8'
            )
            .replace(/\s+/g, ' ');

        expect(install).toContain('import("@/systems/alpha/ui")');
        expect(install).toContain('import("@/systems/beta")');
        expect(install).not.toContain('systems/beta/ui');
    });

    it('a ui layer without the _MODULE_UI export gets no ui loader', async () => {
        const root = fixture(['alpha']);

        write(
            root,
            'systems/alpha/index.ts',
            'export const ALPHA_MODULE = 1;\n'
        );
        write(root, 'systems/alpha/ui/index.ts', 'export const OTHER = 1;\n');

        await syncSystemsIndex(root);

        const install = fs.readFileSync(
            path.join(root, 'components/systems/install.ts'),
            'utf8'
        );

        expect(install).toContain('@/systems/alpha');
        expect(install).not.toContain('alpha/ui');
    });

    it('global.d.ts gets the deduped, sorted i18n namespaces of every meta (budgetKb ignored)', async () => {
        const root = fixture(['alpha', 'beta']);

        write(
            root,
            'systems/alpha/meta.ts',
            `export const ALPHA_META = { i18n: { packs: { battle: ['zebra', 'apple'] }, pages: { draft: ['mango'] }, budgetKb: { packs: { battle: 5 }, pages: { draft: 3 } } } };\n`
        );
        write(
            root,
            'systems/beta/meta.ts',
            `export const BETA_META = { i18n: { packs: { contentLibrary: ['apple', 'kiwi'] } } };\n`
        );

        await syncSystemsIndex(root);

        const text = fs.readFileSync(path.join(root, 'global.d.ts'), 'utf8');

        const names = [...text.matchAll(/^\s*(\w+): typeof import/gm)].map(
            (m) => m[1]
        );

        expect(names).toEqual(['apple', 'kiwi', 'mango', 'zebra']);
        expect((await syncSystemsIndex(root, 'check')).stale).toEqual([]);
    });

    it('is idempotent', async () => {
        const root = fixture(['alpha']);

        await syncSystemsIndex(root);

        expect((await syncSystemsIndex(root, 'check')).stale).toEqual([]);
    });

    it('check names the root whose generated block was edited by hand', async () => {
        const root = fixture(['alpha']);

        await syncSystemsIndex(root);

        const file = path.join(root, 'lib/utils/rules/systems/meta.ts');

        fs.writeFileSync(
            file,
            fs.readFileSync(file, 'utf8').replace('ALPHA_META', 'HAND_EDITED')
        );

        expect((await syncSystemsIndex(root, 'check')).stale).toEqual([
            'lib/utils/rules/systems/meta.ts',
        ]);
    });

    it('rejects a system folder without meta.ts', () => {
        const root = fixture(['alpha']);

        fs.mkdirSync(path.join(root, 'systems/broken'));

        expect(() => systemIdsIn(root)).toThrow(
            'systems/broken: missing meta.ts'
        );
    });

    it('does not take the shared layer for a system', () => {
        const root = fixture(['alpha']);

        fs.mkdirSync(path.join(root, 'systems/_shared'));

        expect(systemIdsIn(root)).toEqual(['alpha']);
    });

    it('rejects a root with the wrong number of generated blocks', async () => {
        const root = fixture(['alpha']);

        write(root, 'lib/utils/rules/systems/meta.ts', `${OPEN}\n${CLOSE}\n`);

        await expect(syncSystemsIndex(root)).rejects.toThrow(
            'lib/utils/rules/systems/meta.ts'
        );
    });

    it('rejects a meta namespace that duplicates a core one', async () => {
        const root = fixture(['alpha']);

        write(
            root,
            'systems/alpha/meta.ts',
            `export const ALPHA_META = { i18n: { packs: { battle: ['spells'] } } };\n`
        );

        await expect(syncSystemsIndex(root)).rejects.toThrow(
            'systems/alpha/meta.ts: i18n namespace "spells" duplicates a core namespace'
        );
    });

    it('rejects a value import in meta.ts', async () => {
        const root = fixture(['alpha']);

        write(
            root,
            'systems/alpha/meta.ts',
            `import { x } from './x';\nexport const ALPHA_META = { i18n: {} };\n`
        );

        await expect(syncSystemsIndex(root)).rejects.toThrow(
            'systems/alpha/meta.ts: only `import type` is allowed'
        );
    });

    it('rejects a meta.ts without the <ID>_META export', async () => {
        const root = fixture(['alpha']);

        write(root, 'systems/alpha/meta.ts', 'export {};\n');

        await expect(syncSystemsIndex(root)).rejects.toThrow(
            'systems/alpha/meta.ts: missing export ALPHA_META'
        );
    });
});
