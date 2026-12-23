import fs from 'node:fs';
import path from 'node:path';

import { type Counts, growthOf, growthVerdict } from './ratchet-growth';
import { countCoreImports } from './system-core-imports';
import { readSource, ROOT } from './system-ratchet-files';
import { scanImporters } from './system-ratchet-imports';
import { scanLiterals } from './system-ratchet-literals';
import {
    scanCoreMessageKeys,
    scanModuleSurface,
    scanSchemaColumns,
    type SurfaceExempt,
} from './system-ratchet-surface';
import { type CountsByModule, scanVocab } from './system-ratchet-vocab';

export * from './system-ratchet-files';
export * from './system-ratchet-imports';
export * from './system-ratchet-literals';
export * from './system-ratchet-surface';
export * from './system-ratchet-vocab';

export const SURFACE_FILE = 'ratchets/system-surface-exempt.json';

export const IMPORTS_FILE = 'ratchets/system-imports-exempt.json';

export const LITERALS_FILE = 'ratchets/system-literals-exempt.json';

export const VOCAB_FILE = 'ratchets/system-vocab-exempt.json';

export const CORE_IMPORTS_FILE = 'ratchets/system-core-imports-exempt.json';

const SUMMARY_TOP = 25;

export interface ImportEntry {
    file: string;
    reason: string;
}

export const readVocabExempt = (): CountsByModule =>
    JSON.parse(readSource(VOCAB_FILE));

export const readSurfaceExempt = (): SurfaceExempt =>
    JSON.parse(readSource(SURFACE_FILE));

export const readImportsExempt = (): ImportEntry[] =>
    JSON.parse(readSource(IMPORTS_FILE));

export const readLiteralsExempt = (): Record<string, number> =>
    JSON.parse(readSource(LITERALS_FILE));

export const readCoreImportsExempt = (): CountsByModule =>
    JSON.parse(readSource(CORE_IMPORTS_FILE));

const sortedObject = (o: Counts): Counts =>
    Object.fromEntries(
        Object.entries(o).sort(([a], [b]) => a.localeCompare(b))
    );

const sortedGroups = (groups: CountsByModule): CountsByModule =>
    Object.fromEntries(
        Object.entries(groups).map(([k, counts]) => [k, sortedObject(counts)])
    );

const ones = (keys: readonly string[]): Counts =>
    Object.fromEntries(keys.map((k) => [k, 1]));

interface Snapshot {
    imports: ImportEntry[];
    surface: SurfaceExempt;
    literals: Counts;
    vocab: CountsByModule;
    coreImports: CountsByModule;
}

/** Each inner entry may only shrink on its own: fewer wfrp words do not pay for new d20 words */
const sectionsOf = (s: Snapshot): Record<string, CountsByModule> => ({
    [IMPORTS_FILE]: { imports: ones(s.imports.map((e) => e.file)) },
    [SURFACE_FILE]: {
        code: s.surface.code,
        schema: ones(s.surface.schema),
        messages: ones(s.surface.messages),
    },
    [LITERALS_FILE]: { literals: s.literals },
    [VOCAB_FILE]: s.vocab,
    [CORE_IMPORTS_FILE]: s.coreImports,
});

const recordedSnapshot = (): Snapshot => ({
    imports: readImportsExempt(),
    surface: readSurfaceExempt(),
    literals: readLiteralsExempt(),
    vocab: readVocabExempt(),
    coreImports: readCoreImportsExempt(),
});

const scannedSnapshot = (): Snapshot => {
    const known = new Map(readImportsExempt().map((e) => [e.file, e.reason]));

    return {
        imports: scanImporters().map((file) => ({
            file,
            reason: known.get(file) ?? 'e1:unassigned',
        })),
        surface: {
            code: sortedObject(scanModuleSurface()),
            schema: scanSchemaColumns(),
            messages: scanCoreMessageKeys(),
        },
        literals: sortedObject(scanLiterals()),
        vocab: sortedGroups(scanVocab()),
        coreImports: sortedGroups(countCoreImports()),
    };
};

export const writeSnapshots = (argv: string[] = process.argv): void => {
    const next = scannedSnapshot();

    const sections = sectionsOf(next);

    const recorded = sectionsOf(recordedSnapshot());

    const verdicts = Object.entries(sections).map(([file, groups]) =>
        growthVerdict(
            file,
            Object.entries(groups).flatMap(([group, counts]) =>
                growthOf(counts, recorded[file][group] ?? {}).map(
                    (line) => `${group} ${line}`
                )
            ),
            argv
        )
    );

    for (const v of verdicts)
        if (v.message) (v.ok ? console.info : console.error)(v.message);

    if (verdicts.some((v) => !v.ok)) process.exit(1);

    const write = (file: string, value: unknown) =>
        fs.writeFileSync(
            path.join(ROOT, file),
            `${JSON.stringify(value, null, 2)}\n`
        );

    write(IMPORTS_FILE, next.imports);
    write(SURFACE_FILE, next.surface);
    write(LITERALS_FILE, next.literals);
    write(VOCAB_FILE, next.vocab);
    write(CORE_IMPORTS_FILE, next.coreImports);
};

const totals = (counts: Counts): string =>
    `${Object.values(counts).reduce((a, b) => a + b, 0)} hits in ${Object.keys(counts).length} files`;

/** What wave-by-wave work is measured by: the rule words each system still has in core, by folder and by file */
const printVocabSummary = (): void => {
    for (const [module, counts] of Object.entries(scanVocab())) {
        const byDir: Counts = {};

        for (const [file, n] of Object.entries(counts)) {
            const dir = file.split('/')[0];

            byDir[dir] = (byDir[dir] ?? 0) + n;
        }

        console.info(
            `\n${module}: ${totals(counts)} (${Object.entries(byDir)
                .sort(([, a], [, b]) => b - a)
                .map(([dir, n]) => `${dir} ${n}`)
                .join(', ')})`
        );

        for (const [file, n] of Object.entries(counts)
            .sort(([, a], [, b]) => b - a)
            .slice(0, SUMMARY_TOP))
            console.info(`  ${String(n).padStart(4)}  ${file}`);
    }
};

if (require.main === module) {
    if (process.argv.includes('--write')) {
        writeSnapshots();

        console.info(
            `imports: ${readImportsExempt().length} files; literals: ${totals(readLiteralsExempt())}`
        );

        for (const [module, counts] of Object.entries(readVocabExempt()))
            console.info(`vocab ${module}: ${totals(counts)}`);

        for (const [layer, counts] of Object.entries(readCoreImportsExempt()))
            console.info(`core imports of ${layer}: ${totals(counts)}`);
    }

    if (process.argv.includes('--summary')) printVocabSummary();
}
