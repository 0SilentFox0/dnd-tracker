import { describe, expect, it, vi } from 'vitest';

import { type Row, ROWS } from './support/scene-state-rows';
import {
    ask,
    CANON,
    FIFTH,
    HOMM,
    LEGACY,
    MAP,
    stateOf,
} from './support/scene-state-world';

import { CORE_BATTLE_OPERATIONS } from '@/lib/server/battles/operations';
import { systemServerUnion } from '@/lib/server/systems/registry';
import type { Ruleset } from '@/lib/utils/rules/schema';

vi.mock('@/lib/server/battle-maps/library-service', () => ({
    getMap: async (_id: string, version = 2) => ({
        version,
        campaignId: 'c1',
        cols: MAP.cols,
        rows: MAP.rows,
        map: MAP,
        walls: MAP.walls,
        bars: [],
    }),
}));
vi.mock('@/lib/server/battle-maps/campaign-limits', () => ({
    campaignMapMaxSide: async () => 200,
}));

const SYSTEMS: [string, Ruleset][] = [
    ['homm', HOMM],
    ['5e', FIFTH],
    ['wfrp', CANON],
    ['wfrp by the legacy edition', LEGACY],
];

/** Operations meant to write the state: what they leave is tested beside each of them */
const WRITERS = new Set([
    'complete',
    'initiative-swap',
    'initiative-swap-respond',
    'morale-check',
    'next-turn',
    'reset',
    'rollback',
    'start',
]);

describe.each(SYSTEMS)('the scene state of %s stays as it was', (_n, rules) => {
    const rows = ROWS.filter((r) => !r.in || r.in.includes(rules));

    it.each<Row>(rows)('$does', async (request) => {
        const after = await ask(rules, request);

        expect(JSON.stringify(after.sceneState)).toBe(
            JSON.stringify(stateOf(rules))
        );
    });
});

it('every battle operation has a row or writes the state on purpose', () => {
    const systemOperations = Object.values(systemServerUnion()).flatMap(
        (server) => Object.keys(server.battle ?? {})
    );

    const inTable = new Set(ROWS.map((r) => r.operation));

    expect(
        [...new Set([...CORE_BATTLE_OPERATIONS, ...systemOperations])].filter(
            (name) => !inTable.has(name) && !WRITERS.has(name)
        )
    ).toEqual([]);
});
