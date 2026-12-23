import fs from 'node:fs';
import path from 'node:path';

import { enforceNoGrowth } from './ratchet-growth';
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
import { scanVocab } from './system-ratchet-vocab';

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

export interface ImportEntry {
    file: string;
    reason: string;
}

export const readVocabExempt = (): Record<string, number> =>
    JSON.parse(readSource(VOCAB_FILE));

export const readSurfaceExempt = (): SurfaceExempt =>
    JSON.parse(readSource(SURFACE_FILE));

export const readImportsExempt = (): ImportEntry[] =>
    JSON.parse(readSource(IMPORTS_FILE));

export const readLiteralsExempt = (): Record<string, number> =>
    JSON.parse(readSource(LITERALS_FILE));

export const readCoreImportsExempt = (): Record<string, number> =>
    JSON.parse(readSource(CORE_IMPORTS_FILE));

const sortedObject = (o: Record<string, number>) =>
    Object.fromEntries(
        Object.entries(o).sort(([a], [b]) => a.localeCompare(b))
    );

const flatSnapshots = (
    imports: string[],
    surface: SurfaceExempt,
    literals: Record<string, number>,
    vocab: Record<string, number> = {},
    coreImports: Record<string, number> = {}
): Record<string, number> => ({
    ...Object.fromEntries(imports.map((f) => [`imports:${f}`, 1])),
    ...Object.fromEntries(
        Object.entries(surface.code).map(([f, n]) => [`surface.code:${f}`, n])
    ),
    ...Object.fromEntries(
        surface.schema.map((s) => [`surface.schema:${s}`, 1])
    ),
    ...Object.fromEntries(
        surface.messages.map((s) => [`surface.messages:${s}`, 1])
    ),
    ...Object.fromEntries(
        Object.entries(literals).map(([f, n]) => [`literals:${f}`, n])
    ),
    ...Object.fromEntries(
        Object.entries(vocab).map(([f, n]) => [`vocab:${f}`, n])
    ),
    ...Object.fromEntries(
        Object.entries(coreImports).map(([f, n]) => [`core-imports:${f}`, n])
    ),
});

const existingSnapshots = (): Record<string, number> => {
    const exists = (f: string) => fs.existsSync(path.join(ROOT, f));

    return flatSnapshots(
        exists(IMPORTS_FILE) ? readImportsExempt().map((e) => e.file) : [],
        exists(SURFACE_FILE)
            ? readSurfaceExempt()
            : { code: {}, schema: [], messages: [] },
        exists(LITERALS_FILE) ? readLiteralsExempt() : {},
        exists(VOCAB_FILE) ? readVocabExempt() : {},
        exists(CORE_IMPORTS_FILE) ? readCoreImportsExempt() : {}
    );
};

export const writeSnapshots = (argv: string[] = process.argv): void => {
    const known = fs.existsSync(path.join(ROOT, IMPORTS_FILE))
        ? new Map(readImportsExempt().map((e) => [e.file, e.reason]))
        : new Map<string, string>();

    const imports = scanImporters().map((file) => ({
        file,
        reason: known.get(file) ?? 'e1:unassigned',
    }));

    const surface: SurfaceExempt = {
        code: sortedObject(scanModuleSurface()),
        schema: scanSchemaColumns(),
        messages: scanCoreMessageKeys(),
    };

    const literals = sortedObject(scanLiterals());

    const vocab = sortedObject(scanVocab());

    const coreImports = sortedObject(countCoreImports());

    enforceNoGrowth(
        'ratchets/system-*.json',
        flatSnapshots(
            imports.map((e) => e.file),
            surface,
            literals,
            vocab,
            coreImports
        ),
        existingSnapshots(),
        argv
    );

    fs.writeFileSync(
        path.join(ROOT, IMPORTS_FILE),
        `${JSON.stringify(imports, null, 2)}\n`
    );

    fs.writeFileSync(
        path.join(ROOT, SURFACE_FILE),
        `${JSON.stringify(surface, null, 2)}\n`
    );
    fs.writeFileSync(
        path.join(ROOT, LITERALS_FILE),
        `${JSON.stringify(literals, null, 2)}\n`
    );
    fs.writeFileSync(
        path.join(ROOT, VOCAB_FILE),
        `${JSON.stringify(vocab, null, 2)}\n`
    );
    fs.writeFileSync(
        path.join(ROOT, CORE_IMPORTS_FILE),
        `${JSON.stringify(coreImports, null, 2)}\n`
    );
};

if (require.main === module && process.argv.includes('--write')) {
    writeSnapshots();

    const lit = readLiteralsExempt();

    const voc = readVocabExempt();

    console.info(
        `imports: ${readImportsExempt().length} files; literals: ${Object.keys(lit).length} files / ${Object.values(lit).reduce((a, b) => a + b, 0)} hits; vocab: ${Object.keys(voc).length} files / ${Object.values(voc).reduce((a, b) => a + b, 0)} hits`
    );
}
