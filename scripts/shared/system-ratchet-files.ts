import fs from 'node:fs';
import path from 'node:path';

import { ROOT_SPECS } from './systems-index';

export const ROOT = path.resolve(__dirname, '../..');

export const SCAN_DIRS = [
    'lib',
    'app',
    'components',
    'types',
    'scripts',
] as const;

export const SYSTEM_ROOTS = ROOT_SPECS.filter((spec) => !spec.derived).map(
    (spec) => spec.file
);

const SKIP_DIRS = new Set(['node_modules', '.next', '__tests__', 'grim-icons']);

const TEST_FILE = /\.test\.tsx?$/;

const SOURCE_FILE = /\.tsx?$/;

export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const sourceFiles = (dirs: readonly string[] = SCAN_DIRS): string[] => {
    const walk = (rel: string): string[] =>
        fs
            .readdirSync(path.join(ROOT, rel), { withFileTypes: true })
            .flatMap((e) => {
                const next = `${rel}/${e.name}`;

                if (e.isDirectory())
                    return SKIP_DIRS.has(e.name) ? [] : walk(next);

                return SOURCE_FILE.test(e.name) && !TEST_FILE.test(e.name)
                    ? [next]
                    : [];
            });

    return dirs
        .filter((d) => fs.existsSync(path.join(ROOT, d)))
        .flatMap(walk)
        .sort();
};

export const readSource = (file: string): string =>
    fs.readFileSync(path.join(ROOT, file), 'utf8');

export const stripComments = (text: string): string =>
    text
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:"'`\\])\/\/.*$/gm, '$1');
