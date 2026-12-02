import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');

const SYSTEMS_DIR = 'systems';

const LAYERS = ['rules', 'server'];

const SKIP_DIRS = new Set(['node_modules', '__tests__']);

const SOURCE_FILE = /\.tsx?$/;

const TEST_FILE = /\.test\.tsx?$/;

const IMPORT_RE =
    /(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)(['"])(@\/[^'"]+)\1/g;

const ALLOWED_ROOTS = [
    '@/lib/utils/battle/kit',
    '@/lib/server/systems/kit',
    '@/lib/utils/common',
    '@/lib/utils/rules/systems',
    '@/lib/server/systems/types',
    '@/types',
    '@/lib/constants',
];

export const isAllowedCorePath = (spec: string): boolean =>
    spec.startsWith('@/systems/') ||
    ALLOWED_ROOTS.some((root) => spec === root || spec.startsWith(`${root}/`));

const walk = (rel: string): string[] =>
    fs
        .readdirSync(path.join(ROOT, rel), { withFileTypes: true })
        .flatMap((e) => {
            const next = `${rel}/${e.name}`;

            if (e.isDirectory()) return SKIP_DIRS.has(e.name) ? [] : walk(next);

            return SOURCE_FILE.test(e.name) && !TEST_FILE.test(e.name)
                ? [next]
                : [];
        });

export const systemSourceFiles = (): string[] =>
    fs
        .readdirSync(path.join(ROOT, SYSTEMS_DIR), { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .flatMap((sys) =>
            LAYERS.map((layer) => `${SYSTEMS_DIR}/${sys.name}/${layer}`)
                .filter((dir) => fs.existsSync(path.join(ROOT, dir)))
                .flatMap(walk)
        )
        .sort();

export const coreImportsOf = (source: string): string[] =>
    [...source.matchAll(IMPORT_RE)]
        .map((m) => m[2])
        .filter((spec) => !isAllowedCorePath(spec));

export const systemOfFile = (file: string): string => file.split('/')[1];

export interface CoreImportRecord {
    file: string;
    spec: string;
}

export const scanCoreImports = (
    files: readonly string[] = systemSourceFiles(),
    read: (file: string) => string = (f) =>
        fs.readFileSync(path.join(ROOT, f), 'utf8')
): CoreImportRecord[] =>
    files.flatMap((file) =>
        coreImportsOf(read(file)).map((spec) => ({ file, spec }))
    );

export const countCoreImports = (
    records: readonly CoreImportRecord[] = scanCoreImports()
): Record<string, number> => {
    const counts: Record<string, number> = {};

    for (const { file } of records) counts[file] = (counts[file] ?? 0) + 1;

    return counts;
};

export interface PathUsage {
    spec: string;
    systems: string[];
    imports: number;
}

export const pathUsage = (
    records: readonly CoreImportRecord[] = scanCoreImports()
): PathUsage[] => {
    const bySpec = new Map<string, { systems: Set<string>; imports: number }>();

    for (const { file, spec } of records) {
        const entry = bySpec.get(spec) ?? { systems: new Set(), imports: 0 };

        entry.systems.add(systemOfFile(file));
        entry.imports += 1;
        bySpec.set(spec, entry);
    }

    return [...bySpec.entries()]
        .map(([spec, e]) => ({
            spec,
            systems: [...e.systems].sort(),
            imports: e.imports,
        }))
        .sort(
            (a, b) =>
                b.systems.length - a.systems.length ||
                b.imports - a.imports ||
                a.spec.localeCompare(b.spec)
        );
};

if (require.main === module) {
    const records = scanCoreImports();

    const usage = pathUsage(records);

    const total = Object.values(countCoreImports(records)).reduce(
        (s, n) => s + n,
        0
    );

    console.log(`total imports: ${total}, distinct paths: ${usage.length}`);

    for (const u of usage.slice(0, Number(process.argv[2] ?? 60)))
        console.log(
            `${u.systems.length} systems\t${u.imports} imports\t${u.spec}\t[${u.systems.join(',')}]`
        );
}
