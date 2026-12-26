import { describe, expect, it } from 'vitest';

import { cellKey, difficultSet, parseCellKey } from '../geometry';
import { referencePaths } from './helpers/reference-paths';

import { ParticipantSide } from '@/lib/constants/battle';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import {
    type PathSearch,
    pathTo,
    searchPaths,
} from '@/lib/utils/battle/grid/movement/path';
import { expandSegments } from '@/lib/utils/battle/grid/movement/path-square';
import { mulberry32, type Rng } from '@/lib/utils/common/rng';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type {
    BattleMapConfig,
    GridKind,
    SpellZoneRuntime,
    TerrainCell,
} from '@/types/battle/grid';

const SIDES = {
    square: ['e', 's'],
    hex: ['n', 'ne', 'se'],
} as const;

const zone = (rng: Rng, casterId: string): SpellZoneRuntime => ({
    casterId,
    spellId: 's',
    spellName: 'Wall',
    side: 'all',
    barrier: {
        blocks: (['enter', 'exit', 'both'] as const)[Math.floor(rng() * 3)],
        who: rng() < 0.5 ? 'all' : 'enemies',
    },
    triggers: {},
});

function randomCase(seed: number, gridType: GridKind) {
    const rng = mulberry32(seed);

    const int = (n: number) => Math.floor(rng() * n);

    const cols = 4 + int(22);

    const rows = 4 + int(22);

    const cell = () => ({ x: int(cols), y: int(rows) });

    const some = (share: number) =>
        rng() < 0.5 ? 0 : Math.floor(cols * rows * share * rng() * rng());

    const keys = (n: number) =>
        Array.from({ length: n }, () => cellKey(cell()));

    const edges = (n: number) =>
        keys(n).map(
            (k) => `${k}:${SIDES[gridType][int(SIDES[gridType].length)]}`
        );

    const terrain: Record<string, TerrainCell> = {};

    for (const k of keys(some(0.3))) terrain[k] = { kind: 'difficult' };

    for (const k of keys(some(0.2)))
        terrain[k] = { kind: rng() < 0.5 ? 'wall' : 'barrier' };

    for (const k of keys(some(0.2)))
        terrain[k] = {
            kind: 'hazard',
            ...(rng() < 0.5 && { difficult: true }),
        };

    const zoned = rng() < 0.4;

    if (zoned)
        for (const k of keys(some(0.4)))
            terrain[k] = {
                ...(terrain[k] ?? { kind: 'feature' }),
                zoneId: rng() < 0.5 ? 'z1' : 'z2',
            };

    const map: BattleMapConfig = testMap(cols, rows, {
        gridType,
        terrain,
        blocked: keys(some(0.15)),
        walls: edges(some(0.6)),
        bars: edges(some(0.2)),
        doors: Object.fromEntries(
            edges(some(0.2)).map((e) => [e, { open: rng() < 0.5 }])
        ),
        ...(zoned && {
            spellZones: { z1: zone(rng, 'p1'), z2: zone(rng, 'm') },
        }),
    });

    const others = Array.from({ length: int(12) }, (_, i) =>
        placed(`p${i}`, {
            at: cell(),
            size: 1 + int(3),
            side: rng() < 0.5 ? ParticipantSide.ALLY : ParticipantSide.ENEMY,
        })
    );

    const mover = placed('m', {
        at: rng() < 0.05 ? { x: -1, y: int(rows) } : cell(),
        size: 1 + int(4),
        side: ParticipantSide.ALLY,
    });

    if (rng() < 0.1) mover.battleData.movement = { fly: 30 };

    return {
        map,
        participants: [mover, ...others],
        mover,
        budget: rng() < 0.2 ? 200 : int(16) + (rng() < 0.3 ? 0.5 : 0),
        avoid: rng() < 0.3 ? new Set(keys(some(0.2))) : undefined,
        rng,
        cell,
    };
}

const listed = ({ cost, parent, preds, anyAngle }: PathSearch) => ({
    cost: [...cost],
    parent: [...parent],
    preds: preds && [...preds],
    anyAngle: !!anyAngle,
});

describe.each(['square', 'hex'] as const)(
    'path search on a %s grid',
    (grid) => {
        it('gives the costs, the parents and their order of the plain search on 400 random maps', () => {
            let cells = 0;

            for (let seed = 1; seed <= 400; seed++) {
                const { map, participants, mover, budget, avoid } = randomCase(
                    seed,
                    grid
                );

                const expected = listed(
                    referencePaths(map, participants, mover, budget, { avoid })
                );

                cells += expected.cost.length;

                expect(
                    listed(
                        searchPaths(map, participants, mover, budget, {
                            avoid,
                            rules: DEFAULT_RULES,
                        })
                    ),
                    `seed ${seed}`
                ).toEqual(expected);
            }

            expect(cells).toBeGreaterThan(10_000);
        });

        it('finds a single route exactly when the full search does, over cells it allows', () => {
            let found = 0;

            for (let seed = 1; seed <= 400; seed++) {
                const { map, participants, mover, budget, cell, rng } =
                    randomCase(seed, grid);

                const start = mover.battleData.position!;

                const { cost, parent } = referencePaths(
                    map,
                    participants,
                    mover,
                    budget
                );

                const ends = [...cost.keys()];

                const to =
                    ends.length && rng() < 0.7
                        ? parseCellKey(ends[Math.floor(rng() * ends.length)])
                        : cell();

                const path = pathTo(map, participants, mover, to, budget);

                expect(!!path, `seed ${seed}`).toBe(cost.has(cellKey(to)));

                if (!path) continue;

                found++;

                expect(path.at(-1)).toEqual(to);

                for (const c of path)
                    expect(
                        parent.has(cellKey(c)) || cellKey(c) === cellKey(start)
                    ).toBe(true);

                if (grid === 'square') continue;

                const slow = mover.battleData.movement
                    ? new Set<string>()
                    : difficultSet(map);

                expect(
                    path.reduce(
                        (sum, c) => sum + (slow.has(cellKey(c)) ? 2 : 1),
                        0
                    )
                ).toBe(cost.get(cellKey(to)));
            }

            expect(found).toBeGreaterThan(150);
        });
    }
);

describe('straight route', () => {
    it('is the line of cells the full search ends with', () => {
        const map = testMap(30, 30);

        const mover = placed('m', { at: { x: 4, y: 7 } });

        const from = mover.battleData.position!;

        const { parent } = referencePaths(map, [mover], mover, 60);

        for (const key of parent.keys()) {
            const [x, y] = key.split(':').map(Number);

            const to = { x: x!, y: y! };

            const chain = [to];

            for (
                let at = parent.get(key);
                at && cellKey(at) !== cellKey(from);
                at = parent.get(cellKey(at))
            )
                chain.unshift(at);

            expect(pathTo(map, [mover], mover, to, 60)).toEqual(
                expandSegments(chain, from)
            );
        }
    });
});
