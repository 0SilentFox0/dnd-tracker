import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

import { D6POOL_SLOT, D6POOL_SYSTEM } from './fixtures/d6pool/definition';
import { D6POOL_META } from './fixtures/d6pool/meta';
import { D6POOL_SERVER } from './fixtures/d6pool/server';
import { D6POOL_UI } from './fixtures/d6pool/ui';
import { assertSystemContract } from './helpers/system-contract';

import { SYSTEM_UI } from '@/components/systems/registry';
import { PACKS } from '@/lib/i18n/scopes/route-scopes';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { SYSTEM_SERVER } from '@/lib/server/systems/registry';
import { mergeSystemOperations } from '@/lib/server/systems/registry';
import { RULE_SYSTEM_REGISTRY } from '@/lib/utils/rules/systems';
import {
    metaOf,
    RULE_SYSTEM_KEYS,
    SYSTEM_META,
    type SystemMeta,
    systemNamespaces,
} from '@/lib/utils/rules/systems/meta';
import { importSpecs } from '@/scripts/shared/system-ratchet/import-specs';
import {
    isSystemDir,
    readRequires,
    SHARED_DIR,
} from '@/scripts/shared/system-requires.mjs';
import { PACK_HOOKS, SYSTEM_MODULE } from '@/scripts/templates/systems';

const ROOT = path.resolve(__dirname, '../..');

const keysOf = (record: Record<string, unknown>) => Object.keys(record).sort();

describe('system exhaustiveness', () => {
    const keys = [...RULE_SYSTEM_KEYS].sort();

    it('keys, logic, ui, server schemas and pack hooks cover the same systems', () => {
        expect(keysOf(RULE_SYSTEM_REGISTRY)).toEqual(keys);
        expect(keysOf(SYSTEM_UI)).toEqual(keys);
        expect(keysOf(SYSTEM_SERVER)).toEqual(keys);
        expect(keysOf(PACK_HOOKS)).toEqual(keys);
        expect(keysOf(SYSTEM_MODULE)).toEqual(keys);
    });

    it('systems/* folders are the meta modules, each with meta.ts and index.ts', () => {
        const folders = fs
            .readdirSync(path.join(ROOT, 'systems'), { withFileTypes: true })
            .filter((d) => d.isDirectory() && isSystemDir(d.name))
            .map((d) => d.name)
            .sort();

        expect(folders).toEqual(SYSTEM_META.map((m) => m.module).sort());
        expect(SYSTEM_META.map((m) => m.module)).not.toContain(SHARED_DIR);

        for (const id of folders)
            for (const file of ['meta.ts', 'index.ts'])
                expect(
                    fs.existsSync(path.join(ROOT, 'systems', id, file)),
                    `systems/${id}/${file}`
                ).toBe(true);
    });

    it.each(['uk', 'en'])(
        'gameTerms.ruleSystem has every key in %s',
        (locale) => {
            const terms = JSON.parse(
                fs.readFileSync(
                    path.join(ROOT, `messages/${locale}/gameTerms.json`),
                    'utf8'
                )
            ) as { ruleSystem: Record<string, string> };

            expect(keysOf(terms.ruleSystem)).toEqual(keys);
        }
    );

    it.each(['uk', 'en'])(
        'every addon has gameTerms.module name and summary in %s',
        (locale) => {
            const terms = JSON.parse(
                fs.readFileSync(
                    path.join(ROOT, `messages/${locale}/gameTerms.json`),
                    'utf8'
                )
            ) as {
                module: Record<string, { name?: string; summary?: string }>;
            };

            for (const meta of (SYSTEM_META as readonly SystemMeta[]).filter(
                (m) => m.kind === 'addon'
            )) {
                expect(
                    terms.module[meta.module]?.name,
                    `${locale}/${meta.module}.name`
                ).toBeTruthy();
                expect(
                    terms.module[meta.module]?.summary,
                    `${locale}/${meta.module}.summary`
                ).toBeTruthy();
            }
        }
    );

    it.each(['uk', 'en'])(
        'every namespace of a meta has a message file in %s',
        (locale) => {
            for (const ns of systemNamespaces())
                expect(
                    fs.existsSync(
                        path.join(ROOT, `messages/${locale}/${ns}.json`)
                    ),
                    `${locale}/${ns}`
                ).toBe(true);
        }
    );

    it('every pack key of a meta is a known pack', () => {
        for (const meta of SYSTEM_META as readonly SystemMeta[])
            for (const key of Object.keys(meta.i18n.packs ?? {}))
                expect(Object.keys(PACKS), `${meta.module}.${key}`).toContain(
                    key
                );
    });

    it('every base system declares ratchet tokens', () => {
        const bases = (SYSTEM_META as readonly SystemMeta[]).filter(
            (m) => (m.kind ?? 'base') === 'base'
        );

        expect(bases.length).toBeGreaterThan(0);

        for (const meta of bases)
            expect(
                meta.tokens?.length,
                `${meta.module}.tokens`
            ).toBeGreaterThan(0);
    });

    it.each(keys)('%s provides the mandatory conditionSet hook', (key) => {
        const set = RULE_SYSTEM_REGISTRY[key].conditionSet;

        expect(typeof set?.apply).toBe('function');
        expect(typeof set?.effectInput).toBe('function');
    });

    it.each(keys)(
        '%s conditionSet form vocabulary names its sourced and leveled keys',
        (key) => {
            const set = RULE_SYSTEM_REGISTRY[key].conditionSet;

            for (const k of set?.form?.sourced ?? [])
                expect(set?.keys, `${key}.${k}`).toContain(k);
        }
    );

    it.each(keys)('%s passes the system contract', (key) => {
        const meta = metaOf(key);

        expect(meta).toBeDefined();

        assertSystemContract(
            meta as NonNullable<typeof meta>,
            RULE_SYSTEM_REGISTRY[key],
            SYSTEM_UI[key],
            SYSTEM_SERVER[key]
        );
    });
});

describe('a base knows none of its modules', () => {
    const metas = SYSTEM_META as readonly SystemMeta[];

    const bases = metas
        .filter((m) => (m.kind ?? 'base') === 'base')
        .map((m) => m.module);

    const sourcesOf = (base: string): string[] =>
        fs
            .readdirSync(path.join(ROOT, 'systems', base), {
                recursive: true,
                encoding: 'utf8',
            })
            .map((f) => `systems/${base}/${f.split(path.sep).join('/')}`)
            .filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'));

    it.each(bases)('%s imports no system that requires it', (base) => {
        const modules = metas
            .filter((m) => m.requires?.includes(base))
            .map((m) => m.module);

        const files = sourcesOf(base);

        expect(modules).not.toEqual([]);
        expect(files).toContain(`systems/${base}/index.ts`);

        const found = files.flatMap((f) =>
            importSpecs(f, fs.readFileSync(path.join(ROOT, f), 'utf8'))
                .filter((spec) =>
                    modules.includes(
                        /^@\/systems\/(\w+)/.exec(spec)?.[1] ?? ''
                    )
                )
                .map((spec) => `${f} imports ${spec}`)
        );

        expect(found).toEqual([]);
    });
});

describe('server operations do not collide', () => {
    it('a system operation key clashing with a core key throws', async () => {
        const key = Object.keys(SYSTEM_SERVER.wfrp.operations ?? {})[0];

        expect(key).toBeDefined();
        expect(() => mergeSystemOperations({ [key]: 1 }, () => 2)).toThrow(
            /Duplicate/
        );
        expect(mergeSystemOperations({ other: 1 }, () => 2)[key]).toBe(2);
    });
});

describe('fixture system d6pool', () => {
    it('passes the same contract as the real systems', () =>
        assertSystemContract(
            D6POOL_META,
            D6POOL_SYSTEM,
            D6POOL_UI,
            D6POOL_SERVER
        ));

    it('a caption of the hero role needs a reader of it, and the other way round', () => {
        const role = textRef('characterProfile.hero.classLabel');

        const captioned = { ...D6POOL_SYSTEM, identity: { role } };

        const reading = { ...D6POOL_SERVER, heroRoles: [async () => new Map()] };

        const check = (
            system: typeof D6POOL_SYSTEM,
            server: typeof D6POOL_SERVER
        ) => assertSystemContract(D6POOL_META, system, D6POOL_UI, server);

        expect(() => check(captioned, D6POOL_SERVER)).toThrow(/hero role/);
        expect(() => check(D6POOL_SYSTEM, reading)).toThrow(/hero role/);
        expect(() => check(captioned, reading)).not.toThrow();
    });

    it('the fixture imports only the contract and core types', () => {
        for (const file of [
            'meta.ts',
            'definition.ts',
            'contract.ts',
            'ui.tsx',
            'server.ts',
        ]) {
            const text = fs.readFileSync(
                path.join(__dirname, `fixtures/d6pool/${file}`),
                'utf8'
            );

            expect(text, file).not.toMatch(/@\/systems\/|@\/scripts\//);
        }
    });

    it('its slot reads its own data and ignores wfrp', () => {
        expect(D6POOL_SLOT.read({ key: 'd6pool', data: { pool: 4 } })).toEqual({
            pool: 4,
        });
        expect(
            D6POOL_SLOT.read({ key: 'wfrp', data: { pool: 4 } })
        ).toBeUndefined();
        expect(
            D6POOL_SLOT.read({ key: 'd6pool', data: { pool: 'x' } })
        ).toBeUndefined();
        expect(D6POOL_SLOT.read(undefined)).toBeUndefined();
        expect(D6POOL_SLOT.write({ pool: 2 })).toEqual({
            key: 'd6pool',
            data: { pool: 2 },
        });
    });

    it('the wfrp slot does not read d6pool data', () => {
        const wfrp = RULE_SYSTEM_REGISTRY.wfrp;

        expect(
            wfrp.characteristics.sheetBlock({
                characteristics: { pool: 3 },
                resources: {},
                rules: { system: { key: 'wfrp' } },
            })?.key
        ).not.toBe('d6pool');
    });
});

describe('eslint isolation requires', () => {
    const systemsDir = pathToFileURL(`${path.join(ROOT, 'systems')}/`);

    it.each(
        (SYSTEM_META as readonly SystemMeta[]).map(
            (m) => [m.module, m.requires ?? []] as const
        )
    )('%s: eslint parse of meta.ts equals META.requires', (id, requires) => {
        expect(readRequires(systemsDir, id)).toEqual([...requires]);
    });
});
