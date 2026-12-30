import fs from 'node:fs';
import path from 'node:path';

import { importSpecs } from './system-ratchet/import-specs';
import { isSystemDir, SHARED_DIR } from './system-requires.mjs';

export interface SharedModule {
    file: string;
    consumers: string[];
}

const SHARED_PREFIX = `@/systems/${SHARED_DIR}/`;

const sourcesIn = (root: string, rel: string): string[] => {
    const dir = path.join(root, rel);

    if (!fs.existsSync(dir)) return [];

    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const next = `${rel}/${e.name}`;

        if (e.isDirectory())
            return e.name === '__tests__' || e.name === 'node_modules'
                ? []
                : sourcesIn(root, next);

        return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)
            ? [next]
            : [];
    });
};

/** Every module of the shared layer with the systems that reach it, directly or through another shared module */
export const sharedModules = (root: string): SharedModule[] => {
    const files = sourcesIn(root, 'systems').sort();

    const shared = new Set(
        files.filter((f) => !isSystemDir(f.split('/')[1]))
    );

    const importers = new Map<string, string[]>();

    for (const file of files) {
        const source = fs.readFileSync(path.join(root, file), 'utf8');

        for (const spec of importSpecs(file, source)) {
            if (!spec.startsWith(SHARED_PREFIX)) continue;

            const base = spec.slice(2);

            const target = ['.ts', '.tsx', '/index.ts', '/index.tsx']
                .map((end) => `${base}${end}`)
                .find((f) => shared.has(f));

            if (target)
                importers.set(target, [...(importers.get(target) ?? []), file]);
        }
    }

    const consumersOf = (file: string, seen: Set<string>): string[] => {
        if (seen.has(file)) return [];

        seen.add(file);

        return (importers.get(file) ?? []).flatMap((from) =>
            shared.has(from)
                ? consumersOf(from, seen)
                : [from.split('/')[1]]
        );
    };

    return [...shared].map((file) => ({
        file,
        consumers: [...new Set(consumersOf(file, new Set()))].sort(),
    }));
};
