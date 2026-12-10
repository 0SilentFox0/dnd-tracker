import * as fs from 'fs';
import * as path from 'path';

import type { ProfileText } from '@/lib/utils/templates/i18n/profile';

export const KINDS = ['units', 'spells'] as const;

export type Kind = (typeof KINDS)[number];

export interface Entry {
    en: ProfileText;
    uk: ProfileText;
}

export function parseKind(value: string | undefined): Kind {
    if (!KINDS.includes(value as Kind))
        throw new Error(`Unknown kind "${value}" (${KINDS.join(' | ')})`);

    return value as Kind;
}

/** The first template keeps the flat `<kind>/` folder; the others use `<kind>/<template>/`. */
export const contentDir = (kind: Kind, template: string) => {
    const nested = path.join(__dirname, kind, template);

    return fs.existsSync(nested) ? nested : path.join(__dirname, kind);
};

export function contentFiles(kind: Kind, template: string): string[] {
    const dir = contentDir(kind, template);

    return fs.existsSync(dir)
        ? fs
              .readdirSync(dir)
              .filter((f) => f.endsWith('.json'))
              .sort()
              .map((f) => path.join(dir, f))
        : [];
}

export const readBatch = (file: string) =>
    JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, Entry>;

export function doneNames(kind: Kind, template: string): Set<string> {
    return new Set(
        contentFiles(kind, template).flatMap((f) => Object.keys(readBatch(f)))
    );
}

export interface TemplateRow {
    slug: string;
    name: string;
    [key: string]: unknown;
}

export function readTemplateRows(kind: Kind, template: string): TemplateRow[] {
    const file = path.join(process.cwd(), 'data/templates', template, `${kind}.json`);

    if (!fs.existsSync(file)) throw new Error(`No ${kind}.json for template "${template}"`);

    return JSON.parse(fs.readFileSync(file, 'utf8')) as TemplateRow[];
}

export const CYRILLIC = /[Ѐ-ӿ]/;
