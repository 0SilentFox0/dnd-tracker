// The battle engine runs in a browser worker: nothing of the server may be in its static graph
import { describe, expect, it } from 'vitest';

import { staticGraph } from './helpers/static-graph';

const ENTRIES = ['lib/workers/battle-sim.worker.ts'];

const FORBIDDEN_FILES =
    /^(lib\/(db(\.ts$|\/)|server\/systems\/)|systems\/[^/]+\/(ui|server)\/)/;

const FORBIDDEN_PACKAGES = /^(node:|server-only$|@prisma\/client)/;

describe('the graph of the battle simulation', () => {
    const { files, packages } = staticGraph(ENTRIES);

    it('walks the engine', () => {
        expect(files).toContain(
            'lib/server/battles/mutations/attack/attack-mutation.ts'
        );
    });

    it('has no database, server systems or node', () => {
        expect([...files].filter((f) => FORBIDDEN_FILES.test(f))).toEqual([]);

        expect(
            [...packages].filter(([name]) => FORBIDDEN_PACKAGES.test(name))
        ).toEqual([]);
    });
});
