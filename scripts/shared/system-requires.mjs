import { existsSync, readdirSync, readFileSync } from 'node:fs';

/** Code two or more systems share; a folder of `systems/` that is not a system */
export const SHARED_DIR = '_shared';

export const isSystemDir = (name) => name !== SHARED_DIR;

export const systemDirNames = (dir) =>
    readdirSync(dir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && isSystemDir(d.name))
        .map((d) => d.name);

export const parseRequires = (source) => {
    const body = /\brequires:\s*\[([^\]]*)\]/.exec(source)?.[1] ?? '';

    return [...body.matchAll(/["'`]([^"'`]+)["'`]/g)].map((m) => m[1]);
};

export const readRequires = (systemsDir, id) => {
    const file = new URL(`${id}/meta.ts`, systemsDir);

    return existsSync(file) ? parseRequires(readFileSync(file, 'utf8')) : [];
};

export const parseKind = (source) =>
    /\bkind:\s*["'`](base|addon|preset)["'`]/.exec(source)?.[1];

export const readKind = (systemsDir, id) => {
    const file = new URL(`${id}/meta.ts`, systemsDir);

    return existsSync(file) ? parseKind(readFileSync(file, 'utf8')) : undefined;
};

const PUBLIC_LAYERS = ['rules', 'server', 'ui', 'hooks'];

/** Bases that open fewer folders to their addons than `PUBLIC_LAYERS` */
const NARROW_BASES = { d20: ['rules'] };

/** Per required base: the files an addon may import from it and the regex of everything else */
export const baseSurfaces = (id, requiresOf, isBase) =>
    requiresOf(id)
        .filter(isBase)
        .map((base) => {
            const layers = NARROW_BASES[base] ?? PUBLIC_LAYERS;

            return {
                base,
                open: layers.map((l) => `@/systems/${base}/${l}/public`),
                // `(?:$|/` keeps ids that only start with the base id (wfrp, wfrpmagic) out of the ban
                regex: `^@/systems/${base}(?:$|/(?!(?:${layers.join('|')})/public$))`,
            };
        });

export const foreignSystemGroup = (id, ids, requiresOf) => {
    const allowed = new Set(requiresOf(id));

    return ids
        .filter((o) => o !== id && !allowed.has(o))
        .map((o) => `@/systems/${o}/**`);
};
