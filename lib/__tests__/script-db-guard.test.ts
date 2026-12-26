import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { ROOT, staticGraph } from './helpers/static-graph';

import {
    GUARD,
    scriptDbUse,
    unguardedScripts,
} from '@/scripts/shared/db-target/script-db-guard';

const LOCAL_ONLY = 'localhost|127\\.0\\.0\\.1';

/**
 * Scripts without the shared guard. Only shrinks. `check` is the code that protects the database instead,
 * `only` is everything a harmless file takes from code that holds the client.
 */
const EXEMPT: Record<
    string,
    { check?: string; only?: string[]; reason: string }
> = {
    'scripts/constructor/assistant-benchmark.ts': {
        check: 'constructorDatabaseTarget(',
        reason: 'stricter: only the local constructor database, also by DIRECT_URL',
    },
    'scripts/constructor/assistant-check.ts': {
        check: 'constructorDatabaseTarget(',
        reason: 'stricter: only the local constructor database, also by DIRECT_URL',
    },
    'scripts/sim/balance-library.ts': {
        check: LOCAL_ONLY,
        reason: 'refuses every remote host, no override',
    },
    'scripts/sim/battle-sweep.ts': {
        check: 'assertLocalProdcopy(',
        reason: 'stricter: only localhost:54322/prodcopy*',
    },
    'scripts/sim/hero-growth-report.ts': {
        only: ['createBattleParticipantFromCharacter'],
        reason: 'reads only: the participant is built, not saved',
    },
    'scripts/sim/log-size.ts': {
        check: LOCAL_ONLY,
        reason: 'refuses every remote host, no override',
    },
    'scripts/sim/simulate-battle.ts': {
        check: LOCAL_ONLY,
        reason: 'refuses every remote host, no override',
    },
    'scripts/templates/lib/snapshot.ts': {
        only: ['prisma'],
        reason: 'reads only, used by the integration tests',
    },
    'scripts/templates/lib/import/validate.ts': {
        only: ['CONTENT_RESOURCES'],
        reason: 'takes the Zod schemas of the resources, no query',
    },
    'scripts/templates/systems/wfrp/after-import.ts': {
        reason: 'the afterImport hook runs only inside lib/import/pack.ts, which calls the guard',
    },
};

const MAX_EXEMPT = 10;

const WRITE_CALL =
    /\.\s*(create|createMany|createManyAndReturn|update|updateMany|updateManyAndReturn|upsert|delete|deleteMany|\$transaction|\$executeRaw\w*|\$queryRawUnsafe)\s*[(`<]/;

const OWN_CLIENTS = [
    'scripts/constructor/assistant-benchmark.ts',
    'scripts/constructor/assistant-check.ts',
    // stands in for the client of lib/db, which takes it from the global
    'scripts/sim/battle-sweep/ordered-reads.ts',
];

const SOURCES = Object.fromEntries(
    (fs.readdirSync(path.join(ROOT, 'scripts'), { recursive: true }) as string[])
        .map((file) => path.posix.join('scripts', file))
        .filter(
            (file) =>
                /(?<!\.d)\.(tsx?|mts|mjs|js)$/.test(file) &&
                !file.includes('__tests__/')
        )
        .map((file) => [file, fs.readFileSync(path.join(ROOT, file), 'utf8')])
);

const reach = new Map<string, boolean>();

const holdsClient = (module: string) => {
    const known = reach.get(module);

    if (known !== undefined) return known;

    const file = ['.ts', '.tsx', '/index.ts']
        .map((ext) => module + ext)
        .find((f) => fs.existsSync(path.join(ROOT, f)));

    const holds = !!file && staticGraph([file]).files.has('lib/db.ts');

    reach.set(module, holds);

    return holds;
};

describe('scripts that can write to the database', () => {
    it(`call ${GUARD}`, () =>
        expect(
            unguardedScripts(
                SOURCES,
                holdsClient,
                new Set(Object.keys(EXEMPT))
            ),
            `call ${GUARD}(process.env.DATABASE_URL, args.includes('--allow-remote')), or assertLocalTarget without that flag, before the first query`
        ).toEqual([]));

    it('the exemptions are needed, checked and do not grow', () => {
        const files = Object.keys(EXEMPT);

        const without = (file: string) =>
            unguardedScripts(
                SOURCES,
                holdsClient,
                new Set(files.filter((f) => f !== file))
            );

        expect(files.filter((f) => without(f).length === 0)).toEqual([]);
        expect(
            files.filter((f) => {
                const { check } = EXEMPT[f];

                return check && !SOURCES[f].includes(check);
            })
        ).toEqual([]);
        expect(files.length).toBeLessThanOrEqual(MAX_EXEMPT);
    });

    it.each(
        Object.entries(EXEMPT).flatMap(([file, { only }]) =>
            only ? [[file, only] as const] : []
        )
    )('%s has nothing but %j to reach the database with', (file, only) => {
        const { writes } = scriptDbUse(
            file,
            SOURCES[file],
            ({ module }) =>
                /^(lib|systems|data)\//.test(module) && holdsClient(module)
        );

        expect(writes).toEqual(only);
        expect(WRITE_CALL.exec(SOURCES[file])?.[0]).toBeUndefined();
    });

    it('use the client of lib/db', () =>
        expect(
            Object.keys(SOURCES).filter(
                (f) => scriptDbUse(f, SOURCES[f]).ownClient
            )
        ).toEqual(OWN_CLIENTS));
});

/** Not seen: `.sh` scripts, SQL sent over HTTP, a client that a package outside CLIENT_PACKAGES opens. Branches count as taken, so a guard in one covers the next; scopes are ignored. */
describe('detector', () => {
    const DB = "import { prisma } from '@/lib/db';\n";

    const writes = (text: string) =>
        scriptDbUse('scripts/a.ts', text).writes.length > 0;

    it.each([
        'prisma.unit.update({ where, data });',
        'const db = prisma as unknown as RawDb;',
        'importUnits(prisma, rows);',
        'prisma.$transaction((tx) => tx.unit.deleteMany());',
        'prisma.$executeRaw`DELETE FROM units`;',
        'prisma.$queryRaw`UPDATE units SET name = ${n} RETURNING id`;',
        'prisma.$queryRawUnsafe(sql);',
        'prisma[model].findMany();',
        'const f = { prisma };',
    ])('counts as a write: %s', (code) => expect(writes(DB + code)).toBe(true));

    it.each([
        'await prisma.unit.findMany({ where });',
        'await prisma.unit.count();',
        'prisma.$queryRaw`SELECT id FROM units`;',
        'main().finally(() => prisma.$disconnect());',
        'type Tx = Pick<typeof prisma, "unit">;',
        'stripe.customers.create({ name });',
    ])('counts as a read: %s', (code) => expect(writes(DB + code)).toBe(false));

    it('sees a client under another name, from import(), Promise.all and new PrismaClient()', () => {
        expect(
            writes(
                "import { prisma as db } from '@/lib/db';\ndb.unit.create({ data });"
            )
        ).toBe(true);
        expect(
            writes(
                "async () => { const { prisma } = await import('@/lib/db'); prisma.unit.create({ data }); }"
            )
        ).toBe(true);
        expect(
            writes(
                "async () => { const [{ x }, { prisma }] = await Promise.all([import('./x'), import('@/lib/db')]); run(prisma, x); }"
            )
        ).toBe(true);
        expect(
            scriptDbUse('scripts/a.ts', 'const db = new PrismaClient();')
        ).toMatchObject({ ownClient: true, writes: ['PrismaClient'] });
    });

    const IMPORT_GUARD = `import { ${GUARD} } from '@/scripts/shared/db-target/seed-target';\n`;

    const guard = `${GUARD}(url, false);\n`;

    const SAVE = "import { save } from '@/lib/server/save';\n";

    const check = (sources: Record<string, string>, trusted?: Set<string>) =>
        unguardedScripts(sources, (m) => m === 'lib/server/save', trusted);

    const caught = (text: string, file = 'scripts/a.ts') =>
        check({ [file]: text }).length > 0;

    it.each([
        ['a call of a server writer', `${SAVE}save();`],
        [
            'a namespace import',
            "import * as s from '@/lib/server/save';\ns.save();",
        ],
        [
            'an object of a server module',
            "import { service } from '@/lib/server/save';\nservice.save();",
        ],
        [
            'a class of a server module',
            "import { Repo } from '@/lib/server/save';\nnew Repo().save();",
        ],
        [
            'a default import',
            "import save from '@/lib/server/save';\nsave();",
        ],
        [
            'a writer passed by reference',
            `${SAVE}await Promise.all(rows.map(save));`,
        ],
        [
            'a writer in a deps object',
            `${SAVE}const deps = { remove: save };\ndeps.remove();`,
        ],
        [
            'a writer from import()',
            "const { save } = await import('@/lib/server/save');\nawait save();",
        ],
        [
            'a member of import()',
            "await (await import('@/lib/server/save')).save();",
        ],
        [
            'require of the client',
            "const { prisma } = require('@/lib/db');\nprisma.unit.deleteMany();",
        ],
        [
            'require of a server writer',
            "require('@/lib/server/save').save();",
        ],
        [
            'import x = require()',
            "import db = require('@/lib/db');\ndb.prisma.unit.deleteMany();",
        ],
        [
            'the client taken off import()',
            "(await import('@/lib/db')).prisma.unit.deleteMany();",
        ],
        [
            'import().then()',
            "import('@/lib/db').then(({ prisma }) => prisma.unit.deleteMany());",
        ],
        [
            'import() kept in a variable',
            "const db = import('@/lib/db');\nrun(await db);",
        ],
        [
            'a namespace import of the client',
            "import * as db from '@/lib/db';\ndb.prisma.unit.deleteMany();",
        ],
        [
            'a path with an extension',
            "import { prisma } from '../lib/db.ts';\nprisma.unit.deleteMany();",
            'scripts/a.mjs',
        ],
        [
            'an alias of PrismaClient',
            "import { PrismaClient as PC } from '@prisma/client';\nnew PC().unit.deleteMany();",
        ],
        [
            'PrismaClient of a namespace',
            "import * as P from '@prisma/client';\nnew P.PrismaClient().unit.deleteMany();",
        ],
        [
            'the pg client',
            "import { Client } from 'pg';\nawait new Client(process.env.DATABASE_URL).query('DELETE FROM units');",
        ],
        [
            'a Supabase client',
            "import { createClient } from '@supabase/supabase-js';\ncreateClient(url, key).from('units').delete();",
        ],
        [
            'psql in execSync',
            "import { execSync } from 'node:child_process';\nexecSync('psql \"$DATABASE_URL\" -c \"DELETE FROM units\"');",
        ],
        [
            'pg_restore in the arguments of spawn',
            "import { spawnSync } from 'child_process';\nspawnSync('docker', ['exec', 'db', 'pg_restore', file]);",
        ],
        [
            'a function whose caller is not seen',
            `${DB}function wipe() { return prisma.unit.deleteMany(); }\nrun('wipe');`,
        ],
        [
            'raw SQL put into $queryRaw',
            `${DB}const sql = 'DELETE FROM units RETURNING id';\nprisma.$queryRaw\`\${Prisma.raw(sql)}\`;`,
        ],
    ])('catches %s', (_, text, file?: string) =>
        expect(caught(text, file)).toBe(true)
    );

    it.each([
        ['a type import', "import type { Save } from '@/lib/server/save';\nconst s: Save = 1;"],
        ['a name used as a type', `${SAVE}type S = typeof save;\nconst s = {} as S;`],
        ['an import for its side effect', "import '@/lib/server/save';\nawait import('@/lib/server/save');"],
        ['a disconnect', "main().finally(async () => { await (await import('@/lib/db')).prisma.$disconnect(); });"],
        ['a read off a namespace', "import * as db from '@/lib/db';\nawait db.prisma.unit.findMany();"],
        ['psql in a text without child_process', "console.log('run psql by hand');"],
    ])('lets pass %s', (_, text) => expect(caught(text)).toBe(false));

    describe('the guard stands before the first write', () => {
        it.each([
            ['at the top', `${guard}await prisma.unit.deleteMany();`],
            [
                'in main, below the helper that writes',
                `const wipe = () => prisma.unit.deleteMany();\nasync function main() {\n${guard}await wipe();\n}\nmain();`,
            ],
            [
                'in a helper that main calls first',
                `async function main() { target(); await prisma.unit.deleteMany(); }\nfunction target() { ${guard} }\nvoid main();`,
            ],
            [
                'in a try inside an expression',
                `async function main() { const host = (() => { try { return ${GUARD}(url, args.remote); } catch { throw new Error('x'); } })(); await prisma.unit.deleteMany(); }\nmain();`,
            ],
            [
                'under a condition of the dry run',
                `async function main() { if (!dryRun) { ${guard} }\nawait prisma.unit.deleteMany(); }\nmain();`,
            ],
            [
                'after a read',
                `async function main() { await prisma.unit.count(); ${guard} await prisma.unit.deleteMany(); }\nmain();`,
            ],
        ])('passes: %s', (_, code) =>
            expect(caught(DB + IMPORT_GUARD + code)).toBe(false)
        );

        it.each([
            ['after the write', `await prisma.unit.deleteMany();\n${guard}`],
            [
                'after the write in main',
                `async function main() { await prisma.unit.deleteMany(); ${guard} }\nmain();`,
            ],
            [
                'in a function nobody calls',
                `function unused() { ${guard} }\nawait prisma.unit.deleteMany();`,
            ],
            [
                'after the call of the helper that writes',
                `const wipe = () => prisma.unit.deleteMany();\nasync function main() { await wipe(); ${guard} }\nmain();`,
            ],
            [
                'with every host allowed',
                `${GUARD}(url, true);\nawait prisma.unit.deleteMany();`,
            ],
            [
                'without the second argument',
                `${GUARD}(url);\nawait prisma.unit.deleteMany();`,
            ],
        ])('refuses: %s', (_, code) =>
            expect(caught(DB + IMPORT_GUARD + code)).toBe(true)
        );

        it('covers what follows a function only when that function is called', () => {
            const first = `async function first() { ${guard} await prisma.unit.count(); }\n`;

            const purge = 'async () => { await prisma.unit.deleteMany(); }';

            const run = 'void COMMANDS[process.argv[2]]();';

            const all = (code: string) => caught(DB + IMPORT_GUARD + code);

            expect(
                all(`${first}const COMMANDS = { first, purge: ${purge} };\n${run}`)
            ).toBe(true);
            expect(
                all(
                    `const COMMANDS = { first: async () => { ${guard} }, purge: ${purge} };\n${run}`
                )
            ).toBe(true);
            expect(
                all(
                    `const wipe = ${purge};\nasync function a() { ${guard} await wipe(); }\nconst COMMANDS = { a, b: () => wipe() };\n${run}`
                )
            ).toBe(true);
            expect(
                all(
                    `cli.command('a', async () => { ${guard} });\ncli.command('b', ${purge});`
                )
            ).toBe(true);
            expect(
                all(
                    `const COMMANDS = { first: async () => { ${guard} await prisma.unit.deleteMany(); } };\n${run}`
                )
            ).toBe(false);
            expect(
                all(
                    `${first}const COMMANDS = { first };\nasync function main() { await first(); await prisma.unit.deleteMany(); }\nmain();`
                )
            ).toBe(false);
        });

        it('assertLocalTarget is the guard of a script without --allow-remote', () => {
            const local =
                "import { assertLocalTarget } from '@/scripts/shared/db-target/local-target';\n";

            expect(
                caught(
                    `${DB}${local}assertLocalTarget(url);\nawait prisma.unit.deleteMany();`
                )
            ).toBe(false);
            expect(
                caught(
                    `${DB}${local}await prisma.unit.deleteMany();\nassertLocalTarget(url);`
                )
            ).toBe(true);
        });

        it('a local function of the same name is not the guard', () =>
            expect(
                caught(
                    `${DB}const ${GUARD} = () => {};\n${GUARD}(url, false);\nawait prisma.unit.deleteMany();`
                )
            ).toBe(true));

        it('knows the guard by import() and under another name', () => {
            expect(
                caught(
                    `async function main() { const [{ ${GUARD} }, { prisma }] = await Promise.all([import('./shared/db-target/seed-target'), import('@/lib/db')]); ${guard} await prisma.unit.deleteMany(); }\nmain();`
                )
            ).toBe(false);
            expect(
                caught(
                    `${DB}import { ${GUARD} as guard } from './shared/db-target/seed-target';\nguard(url, false);\nprisma.unit.deleteMany();`
                )
            ).toBe(false);
        });
    });

    describe('the admin client of Supabase', () => {
        const ADMIN =
            "import { createAdminClient } from '@/lib/supabase/admin';\n";

        it.each([
            "await createAdminClient().from('units').delete().neq('id', '');",
            "const admin = createAdminClient();\nawait admin.from('units').update({ a: 1 }).eq('id', id);",
            "const units = createAdminClient().from('units');\nawait units.upsert(rows);",
            "const admin = createAdminClient();\nawait admin.schema('x').from('units').insert(rows);",
            "await createAdminClient().rpc('wipe');",
            "const wipe = (db: SupabaseClient) => db.from('units').delete();\nwipe(createAdminClient());",
        ])('writes to the database: %s', (code) => {
            expect(caught(ADMIN + code)).toBe(true);
            expect(caught(ADMIN + IMPORT_GUARD + guard + code)).toBe(false);
        });

        it.each([
            'await createAdminClient().storage.from(BUCKET).update(name, body);',
            "const storage = createAdminClient().storage.from('maps');\nawait storage.update(name, body);",
            'const { storage } = createAdminClient();\nawait storage.from(BUCKET).update(name, body);',
            'const files = createAdminClient().storage;\nawait files.from(BUCKET).update(name, body);',
            "const { data } = await createAdminClient().from('units').select('id');",
            'const seen = new Set(Array.from(rows));\nseen.delete(row);\ncreateAdminClient().storage.from(BUCKET).remove(rows);',
            'function f(a) { const b = a; b.delete(1); }\nfunction g(b) { const a = b; }',
        ])('does not: %s', (code) => expect(caught(ADMIN + code)).toBe(false));

        it('a helper that writes through it passes the need on', () =>
            expect(
                check({
                    'scripts/lib/wipe.ts':
                        "export const wipe = (db: SupabaseClient) => db.from('units').delete();",
                    'scripts/a.ts': `${ADMIN}import { wipe } from './lib/wipe';\nwipe(createAdminClient());`,
                })
            ).toEqual(['scripts/a.ts']));
    });

    describe('helpers', () => {
        const helper = `${DB}export const save = () => prisma.unit.create({ data });\nexport const parse = () => 1;`;

        const user = (...lines: string[]) =>
            ["import { save, parse } from '@/scripts/lib/save';", ...lines].join(
                '\n'
            );

        const good = `${IMPORT_GUARD}${user(guard, 'save();')}`;

        const lib = { 'scripts/lib/save.ts': helper };

        it('a helper nobody imports is reported itself', () =>
            expect(check(lib)).toEqual(['scripts/lib/save.ts']));

        it('every script that uses its writer needs the guard first', () => {
            expect(check({ ...lib, 'scripts/a.ts': good })).toEqual([]);

            const both = {
                ...lib,
                'scripts/a.ts': good,
                'scripts/b.ts': user('save();'),
            };

            expect(check(both)).toEqual(['scripts/b.ts']);
            expect(check(both, new Set(['scripts/b.ts']))).toEqual([]);
        });

        it('a script that takes only a harmless function of it does not', () =>
            expect(
                check({
                    ...lib,
                    'scripts/a.ts': good,
                    'scripts/b.ts': user('parse();'),
                })
            ).toEqual([]));

        it('a helper of a helper passes the need on', () => {
            const middle = `${user()}\nexport const saveAll = () => rows.map(save);`;

            const top = "import { saveAll } from './lib/all';\nsaveAll();";

            expect(
                check({
                    ...lib,
                    'scripts/lib/all.ts': middle,
                    'scripts/a.ts': top,
                })
            ).toEqual(['scripts/a.ts']);
        });

        it('a helper that calls the guard itself needs none around it', () =>
            expect(
                check({
                    'scripts/lib/save.ts': `${DB}${IMPORT_GUARD}export async function save() { ${guard} await prisma.unit.create({ data }); }`,
                    'scripts/b.ts': user('save();'),
                })
            ).toEqual([]));

        it('a helper with its own entry needs its own guard', () =>
            expect(
                check({
                    'scripts/lib/save.ts': `${helper}\nif (require.main === module) save();`,
                    'scripts/a.ts': good,
                })
            ).toEqual(['scripts/lib/save.ts']));

        it('a client exported by a helper is the client', () => {
            const reexport = "export { prisma } from '@/lib/db';";

            const use =
                "import { prisma } from './lib/client';\nprisma.unit.deleteMany();";

            expect(
                check({
                    'scripts/lib/client.ts': reexport,
                    'scripts/a.ts': use,
                })
            ).toEqual(['scripts/a.ts']);
            expect(
                check({
                    'scripts/lib/client.ts': "export * from '@/lib/db';",
                    'scripts/a.ts': use,
                })
            ).toEqual(['scripts/a.ts']);
        });
    });
});
