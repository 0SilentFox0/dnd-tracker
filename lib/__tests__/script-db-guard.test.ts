import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { ROOT, staticGraph } from './helpers/static-graph';

import {
    GUARD,
    scriptDbUse,
    unguardedScripts,
} from '@/scripts/shared/script-db-guard';

const LOCAL_ONLY = 'localhost|127\\.0\\.0\\.1';

/** Scripts without the shared guard. Only shrinks; `check` is the code that protects the database instead. */
const EXEMPT: Record<string, { check?: string; reason: string }> = {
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
    'scripts/sim/hero-growth-report.ts': { reason: 'reads only' },
    'scripts/sim/log-size.ts': {
        check: LOCAL_ONLY,
        reason: 'refuses every remote host, no override',
    },
    'scripts/sim/simulate-battle.ts': {
        check: LOCAL_ONLY,
        reason: 'refuses every remote host, no override',
    },
    'scripts/templates/lib/snapshot.ts': {
        reason: 'reads only, used by the integration tests',
    },
    'scripts/templates/systems/wfrp/after-import.ts': {
        reason: 'the afterImport hook runs only inside import-pack.ts, which calls the guard',
    },
};

const MAX_EXEMPT = 9;

const OWN_CLIENTS = [
    'scripts/constructor/assistant-benchmark.ts',
    'scripts/constructor/assistant-check.ts',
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
            `call ${GUARD}(process.env.DATABASE_URL, args.includes('--allow-remote')) before the first query`
        ).toEqual([]));

    it('the exemptions are needed, checked and do not grow', () => {
        const unguarded = unguardedScripts(SOURCES, holdsClient);

        expect(
            Object.keys(EXEMPT).filter((f) => !unguarded.includes(f))
        ).toEqual([]);
        expect(
            Object.entries(EXEMPT)
                .filter(([f, { check }]) => check && !SOURCES[f].includes(check))
                .map(([f]) => f)
        ).toEqual([]);
        expect(Object.keys(EXEMPT).length).toBeLessThanOrEqual(MAX_EXEMPT);
    });

    it('use the client of lib/db', () =>
        expect(
            Object.keys(SOURCES).filter(
                (f) => scriptDbUse(f, SOURCES[f]).ownClient
            )
        ).toEqual(OWN_CLIENTS));
});

describe('detector', () => {
    const DB = "import { prisma } from '@/lib/db';\n";

    const writes = (text: string) => scriptDbUse('scripts/a.ts', text).writes;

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
        ).toMatchObject({ ownClient: true, writes: true });
    });

    const guard = `${GUARD}(url, false);\n`;

    const check = (sources: Record<string, string>, trusted?: Set<string>) =>
        unguardedScripts(sources, (m) => m === 'lib/server/save', trusted);

    it('a helper is covered when every script importing it calls the guard', () => {
        const helper = `${DB}export const save = () => prisma.unit.create({ data });`;

        const a = `import { save } from './lib/save';\n${guard}save();`;

        const b = "import { save } from '@/scripts/lib/save';\nsave();";

        expect(check({ 'scripts/lib/save.ts': helper })).toEqual([
            'scripts/lib/save.ts',
        ]);
        expect(
            check({ 'scripts/lib/save.ts': helper, 'scripts/a.ts': a })
        ).toEqual([]);

        const both = {
            'scripts/lib/save.ts': helper,
            'scripts/a.ts': a,
            'scripts/b.ts': b,
        };

        expect(check(both)).toEqual(['scripts/lib/save.ts']);
        expect(check(both, new Set(['scripts/b.ts']))).toEqual([]);
    });

    it('a call of server code that holds the client needs the guard, a type import does not', () => {
        expect(
            check({
                'scripts/a.ts':
                    "import { save } from '@/lib/server/save';\nsave();",
                'scripts/b.ts':
                    "import type { Save } from '@/lib/server/save';\nconst s: Save = 1;",
                'scripts/c.ts': `import { save } from '@/lib/server/save';\n${guard}save();`,
            })
        ).toEqual(['scripts/a.ts']);
    });
});
