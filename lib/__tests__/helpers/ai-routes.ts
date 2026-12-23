import fs from 'node:fs';
import path from 'node:path';

import { importSpecs, resolveSpec, ROOT } from './static-graph';

const AI_IMPORT = /import\s*\{([^}]*)\}\s*from\s*["']ai["']/g;

const MODEL_CALL =
    /^(?:(?:experimental_)?(?:generate|stream|embed|transcribe|rerank)\w*|\w*Agent)$/;

const DYNAMIC_IMPORT = /\bimport\(\s*["']([^"']+)["']/g;

export const callsModel = (source: string): boolean =>
    [...source.matchAll(AI_IMPORT)].some(([, names]) =>
        names
            .split(',')
            .map((name) => name.trim().split(/\s+as\s+/)[0])
            .some((name) => MODEL_CALL.test(name))
    );

export function routeFiles(dir = 'app/api'): string[] {
    return fs
        .readdirSync(path.join(ROOT, dir), { withFileTypes: true })
        .flatMap((entry) => {
            const file = `${dir}/${entry.name}`;

            if (entry.isDirectory())
                return entry.name === '__tests__' ? [] : routeFiles(file);

            return entry.name === 'route.ts' ? [file] : [];
        });
}

type Module = { model: boolean; imports: string[] };

function readModule(file: string): Module {
    const source = fs.readFileSync(file, 'utf8');

    const specs = [
        ...importSpecs(source),
        ...[...source.matchAll(DYNAMIC_IMPORT)].map(([, spec]) => spec),
    ];

    return {
        model: callsModel(source),
        imports: specs.flatMap((spec) => resolveSpec(file, spec) ?? []),
    };
}

/** Routes whose import graph, `import()` included, holds a file that calls a model through the AI SDK. */
export function aiRoutes(): string[] {
    const modules = new Map<string, Module>();

    const load = (file: string) => {
        const known = modules.get(file) ?? readModule(file);

        modules.set(file, known);

        return known;
    };

    return routeFiles().filter((route) => {
        const queue = [path.join(ROOT, route)];

        const seen = new Set(queue);

        for (const file of queue) {
            const { model, imports } = load(file);

            if (model) return true;

            for (const next of imports) {
                if (seen.has(next)) continue;

                seen.add(next);
                queue.push(next);
            }
        }

        return false;
    });
}
