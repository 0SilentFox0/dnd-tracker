import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Deltas of the battle answer: both sides are built by the same code, and a false difference only resends a field */
const HOT_PATHS = [
    'lib/utils/battle/pipeline/battle-response.ts',
    'lib/utils/battle/modes/maze/delta.ts',
    'lib/utils/battle/view/scene-maps.ts',
];

const sources = (dir: string): string[] =>
    readdirSync(join(process.cwd(), dir), { withFileTypes: true }).flatMap(
        (entry) => {
            const path = `${dir}/${entry.name}`;

            if (entry.isDirectory())
                return entry.name === '__tests__' ? [] : sources(path);

            return /\.tsx?$/.test(entry.name) ? [path] : [];
        }
    );

// a comparison operator on either side of a JSON.stringify(...) call
const COMPARED =
    /JSON\.stringify\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)\s*[!=]==|[!=]==\s*JSON\.stringify\(/;

describe('stored values are compared key order apart', () => {
    it('no comparison of raw JSON.stringify texts: use jsonEqual', () => {
        const found = ['app', 'components', 'lib', 'systems']
            .flatMap(sources)
            .filter((file) => !HOT_PATHS.includes(file))
            .filter((file) =>
                COMPARED.test(readFileSync(join(process.cwd(), file), 'utf8'))
            );

        expect(found).toEqual([]);
    });
});
