import fs from 'node:fs';
import path from 'node:path';

import { importSpecs } from './import-specs';
import { SYSTEM_UI_KIT } from './ui-layers.mjs';

const ROOT = path.resolve(__dirname, '../..');

const SYSTEMS_DIR = 'systems';

const SKIP_DIRS = new Set(['node_modules', '__tests__']);

const SOURCE_FILE = /\.tsx?$/;

const TEST_FILE = /\.test\.tsx?$/;

const ALLOWED_ROOTS = [
    '@/lib/utils/battle/kit',
    '@/lib/server/systems/kit',
    '@/lib/utils/common',
    '@/lib/utils/rules/systems',
    '@/lib/server/systems/types',
    '@/lib/server/systems/lookup',
    '@/types',
    '@/lib/constants',
];

/** The index is the public path of the choice engine, a deeper path still counts */
const ALLOWED_EXACT: readonly string[] = ['@/lib/utils/characters/choices'];

/** What `ui-layers/zone` gives to system UI: the kits and the domain-free bottom of core */
const UI_ALLOWED_ROOTS = [
    '@/components/ui',
    '@/components/hud',
    '@/components/common',
    '@/components/systems/types',
    '@/lib/hooks/common',
    '@/lib/hooks/systems-kit',
];

const UI_ALLOWED_EXACT: readonly string[] = ['@/lib/utils', ...SYSTEM_UI_KIT];

const UI_LAYERS = ['ui', 'hooks'];

const API_KIT = '@/lib/api/systems-kit';

const API_LAYERS = ['api', 'hooks'];

const under = (roots: readonly string[], spec: string): boolean =>
    roots.some((root) => spec === root || spec.startsWith(`${root}/`));

export const isAllowedCorePath = (spec: string, layer = 'rules'): boolean =>
    spec.startsWith('@/systems/') ||
    under(ALLOWED_ROOTS, spec) ||
    ALLOWED_EXACT.includes(spec) ||
    (API_LAYERS.includes(layer) && spec === API_KIT) ||
    (UI_LAYERS.includes(layer) &&
        (under(UI_ALLOWED_ROOTS, spec) || UI_ALLOWED_EXACT.includes(spec)));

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

export const systemSourceFiles = (): string[] => walk(SYSTEMS_DIR).sort();

/** `systems/<id>/<layer>/...`; files next to `index.ts` are the layer `root` */
export const layerOfFile = (file: string): string => {
    const parts = file.split('/');

    return parts.length > 3 ? parts[2] : 'root';
};

/** `rules` and `server` stay one counter, so its numbers compare with the ones before the other layers were counted */
export const counterOfFile = (file: string): string => {
    const layer = layerOfFile(file);

    return layer === 'rules' || layer === 'server' ? 'rules+server' : layer;
};

export const coreImportsOf = (file: string, source: string): string[] =>
    importSpecs(file, source).filter(
        (spec) =>
            spec.startsWith('@/') && !isAllowedCorePath(spec, layerOfFile(file))
    );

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
        coreImportsOf(file, read(file)).map((spec) => ({ file, spec }))
    );

/** `{ counter: { file: imports } }` */
export const countCoreImports = (
    records: readonly CoreImportRecord[] = scanCoreImports()
): Record<string, Record<string, number>> => {
    const counts: Record<string, Record<string, number>> = {};

    for (const { file } of records) {
        const counter = (counts[counterOfFile(file)] ??= {});

        counter[file] = (counter[file] ?? 0) + 1;
    }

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

    for (const [counter, files] of Object.entries(countCoreImports(records)))
        console.log(
            `${counter}: ${Object.values(files).reduce((s, n) => s + n, 0)} imports in ${Object.keys(files).length} files`
        );

    console.log(
        `total imports: ${records.length}, distinct paths: ${usage.length}`
    );

    for (const u of usage.slice(0, Number(process.argv[2] ?? 60)))
        console.log(
            `${u.systems.length} systems\t${u.imports} imports\t${u.spec}\t[${u.systems.join(',')}]`
        );
}
