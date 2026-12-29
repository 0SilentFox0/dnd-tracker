// The battle engine runs in a browser worker: nothing of the server may be in its static graph
import { describe, expect, it } from 'vitest';

import { staticGraph } from './helpers/static-graph';

const M = 'lib/server/battles/mutations';

const ENTRIES = [
    `${M}/attack/attack-mutation.ts`,
    `${M}/spell/spell-mutation.ts`,
    `${M}/ability-action/ability-action-mutation.ts`,
    `${M}/bonus-action/bonus-action-mutation.ts`,
    `${M}/check-roll/check-roll-mutation.ts`,
    `${M}/counter-window/counter-window-mutation.ts`,
];

const FORBIDDEN_FILES = /^lib\/(db(\.ts$|\/)|server\/systems\/)/;

const FORBIDDEN_PACKAGES = /^(node:|server-only$|@prisma\/client)/;

describe('the graph of the battle simulation', () => {
    const { files, packages } = staticGraph(ENTRIES);

    it('walks the engine', () => {
        expect(files.size).toBeGreaterThan(ENTRIES.length * 5);
    });

    it('has no database, server systems or node', () => {
        expect([...files].filter((f) => FORBIDDEN_FILES.test(f))).toEqual([]);

        expect(
            [...packages].filter(([name]) => FORBIDDEN_PACKAGES.test(name))
        ).toEqual([]);
    });
});
