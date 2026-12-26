import fs from 'node:fs';
import path from 'node:path';

import { formattedForLimit } from './formatted';
import { listSourceFiles } from './type-escapes';

const ROOT = path.resolve(__dirname, '../../..');

export const FILE_SIZE_LIMIT = 500;

export const countLines = (text: string): number =>
    text.length === 0
        ? 0
        : text.split('\n').length - (text.endsWith('\n') ? 1 : 0);

export const listStylesheets = () =>
    listSourceFiles(['lib', 'components', 'app', 'systems'], /\.css$/);

export const collectOversize = async (): Promise<Record<string, number>> => {
    const found: Record<string, number> = {};

    for (const file of [...listSourceFiles(), ...listStylesheets()]) {
        const code = fs.readFileSync(path.join(ROOT, file), 'utf8');

        // .prettierignore leaves stylesheets as written
        const n = countLines(
            file.endsWith('.css')
                ? code
                : await formattedForLimit(code, file, FILE_SIZE_LIMIT)
        );

        if (n > FILE_SIZE_LIMIT) found[file] = n;
    }

    return found;
};

export const fileSizeProblems = (
    found: Record<string, number>,
    exempt: Record<string, number>
): string[] => [
    ...Object.entries(found)
        .filter(([file, n]) => n > (exempt[file] ?? FILE_SIZE_LIMIT))
        .map(([file, n]) =>
            file in exempt
                ? `file grew: ${file} has ${n} lines, exempt ${exempt[file]}`
                : `file over ${FILE_SIZE_LIMIT} lines: ${file} has ${n}`
        ),
    ...Object.keys(exempt)
        .filter((file) => !(file in found))
        .map((file) => `stale entry (now small or gone): ${file}`),
    ...Object.entries(found)
        .filter(([file, n]) => file in exempt && n < exempt[file])
        .map(
            ([file, n]) =>
                `lower the entry: ${file} has ${n}, exempt ${exempt[file]}`
        ),
];
