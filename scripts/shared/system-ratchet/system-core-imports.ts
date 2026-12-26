import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

import { importSpecs } from './import-specs';

import { isAllowedCorePath, layerOfFile } from '@/scripts/shared/system-core-roots.mjs';

const ROOT = path.resolve(__dirname, '../../..');

const SYSTEMS_DIR = 'systems';

const SKIP_DIRS = new Set(['node_modules', '__tests__']);

const SOURCE_FILE = /\.tsx?$/;

const TEST_FILE = /\.test\.tsx?$/;

export { isAllowedCorePath, layerOfFile };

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

const KIT_DIRS = [
    'lib/utils/battle/kit',
    'lib/utils/systems-kit',
    'lib/server/systems/kit',
    'lib/hooks/systems-kit',
];

export const kitEntryFiles = (): string[] => KIT_DIRS.flatMap(walk).sort();

const parse = (file: string) =>
    ts.createSourceFile(
        file,
        fs.readFileSync(path.join(ROOT, file), 'utf8'),
        ts.ScriptTarget.Latest,
        true
    );

const specOfEntry = (file: string): string =>
    `@/${file.replace(/(\/index)?\.tsx?$/, '')}`;

/** `spec#name` of everything a system (tests included) or another kit entry takes from the kit */
const takenFromKit = (): Set<string> => {
    const all = (rel: string): string[] =>
        fs
            .readdirSync(path.join(ROOT, rel), { withFileTypes: true })
            .flatMap((e) => {
                const next = `${rel}/${e.name}`;

                if (e.isDirectory()) return all(next);

                return SOURCE_FILE.test(e.name) ? [next] : [];
            });

    const taken = new Set<string>();

    const visit = (node: ts.Node): void => {
        if (
            (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
            node.moduleSpecifier &&
            ts.isStringLiteral(node.moduleSpecifier)
        ) {
            const spec = node.moduleSpecifier.text;

            const names = ts.isImportDeclaration(node)
                ? node.importClause?.namedBindings
                : node.exportClause;

            if (
                names &&
                (ts.isNamedImports(names) || ts.isNamedExports(names))
            )
                for (const e of names.elements)
                    taken.add(`${spec}#${(e.propertyName ?? e.name).text}`);
        }

        // `const { a } = await import(spec)`
        if (
            ts.isVariableDeclaration(node) &&
            ts.isObjectBindingPattern(node.name) &&
            node.initializer &&
            ts.isAwaitExpression(node.initializer) &&
            ts.isCallExpression(node.initializer.expression)
        ) {
            const [spec] = node.initializer.expression.arguments;

            if (spec && ts.isStringLiteral(spec))
                for (const e of node.name.elements)
                    taken.add(
                        `${spec.text}#${(e.propertyName ?? e.name).getText()}`
                    );
        }

        ts.forEachChild(node, visit);
    };

    all(SYSTEMS_DIR).forEach((file) => visit(parse(file)));

    return taken;
};

export const unusedKitExports = (): string[] => {
    const taken = takenFromKit();

    return kitEntryFiles().flatMap((file) =>
        parse(file).statements.flatMap((s) =>
            ts.isExportDeclaration(s) &&
            s.exportClause &&
            ts.isNamedExports(s.exportClause)
                ? s.exportClause.elements
                      .map((e) => `${specOfEntry(file)}#${e.name.text}`)
                      .filter((key) => !taken.has(key))
                : []
        )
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
