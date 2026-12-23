import fs from 'node:fs';
import path from 'node:path';

import { listSourceFiles } from './type-escapes';

import { readSource, stripComments } from '@/scripts/shared/system-ratchet';
import { listPackKeys, packPath } from '@/scripts/templates/lib/pack';

const MIN_LENGTH = 4;

/** Their one-word English names are ordinary words too (Key, Success, Alert, Attack, Light), so only names of several words are looked for */
const ORDINARY_WORD_KINDS = new Set([
    'artifacts',
    'artifact-sets',
    'backgrounds',
    'feats',
    'main-skills',
    'skills',
    'spell-groups',
]);

const readJson = <T>(file: string): T =>
    JSON.parse(fs.readFileSync(file, 'utf8')) as T;

type Named = { name?: unknown };

const englishNames = (pack: string): string[] =>
    fs
        .readdirSync(packPath(pack, '.'))
        .filter((f) => f.endsWith('.json'))
        .flatMap((f) => {
            const rows = readJson<unknown>(packPath(pack, f));

            if (!Array.isArray(rows)) return [];

            const ordinary = ORDINARY_WORD_KINDS.has(path.basename(f, '.json'));

            return (rows as Named[]).flatMap(({ name }) =>
                typeof name === 'string' && (!ordinary || name.includes(' '))
                    ? [name]
                    : []
            );
        });

const translatedNames = (pack: string): string[] => {
    const dir = packPath(pack, 'i18n');

    if (!fs.existsSync(dir)) return [];

    return fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .flatMap((f) =>
            Object.entries(
                readJson<Record<string, { text?: string }>>(path.join(dir, f))
            ).flatMap(([key, entry]) =>
                /^[^/]+\/[^/]+\/name$/.test(key) && entry.text
                    ? [entry.text]
                    : []
            )
        );
};

/** Names of the rows of every template package, English and translated */
export const contentNames = (): Set<string> =>
    new Set(
        listPackKeys()
            .flatMap((pack) => [
                ...englishNames(pack),
                ...translatedNames(pack),
            ])
            .filter((n) => n.length >= MIN_LENGTH)
    );

/** Every quote may open a literal, so an apostrophe before it does not hide a name */
export const quotedNames = (
    source: string,
    names: ReadonlySet<string>,
    file?: string
): string[] => {
    const text = stripComments(source, file);

    const found = new Set<string>();

    for (const { index, 0: quote } of text.matchAll(/["'`]/g)) {
        const end = text.indexOf(quote, index + 1);

        const value = end < 0 ? '' : text.slice(index + 1, end);

        if (names.has(value)) found.add(value);
    }

    return [...found];
};

// landing: static marketing; import/fields: column names and example values, not the engine
const SKIPPED = ['components/landing/', 'lib/utils/content/import/fields/'];

/** `<file>: <name>` for every content name written as a string literal */
export const scanContentNames = (dirs: readonly string[]): string[] => {
    const names = contentNames();

    return listSourceFiles(dirs)
        .filter((file) => !SKIPPED.some((dir) => file.startsWith(dir)))
        .flatMap((file) =>
            quotedNames(readSource(file), names, file).map(
                (n) => `${file}: ${n}`
            )
        );
};
