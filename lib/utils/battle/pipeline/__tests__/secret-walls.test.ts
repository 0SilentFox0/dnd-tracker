import { describe, expect, it } from 'vitest';

import { creature, DM, get, mutate, type State } from './helpers/secrets';

import { ParticipantSide } from '@/lib/constants/battle';
import { knownMap } from '@/lib/utils/battle/fog/known-map';
import { fogSightOfPlayers } from '@/lib/utils/battle/fog/participant-visibility';
import {
    withoutUnseenHazards,
    zonesOfPlayers,
} from '@/lib/utils/battle/fog/unseen-hazards';
import type { BattleScene, ClientBattleDelta } from '@/types/api';
import type {
    BattleMapConfig,
    BattleMapState,
    FogMode,
    MapLight,
    RevealedRun,
    SpellZoneRuntime,
} from '@/types/battle/grid';

const ME = { userId: 'u-me' };

const MASTER = { isDM: true, userId: DM };

const ps = [
    creature('mira', 'u-me', 1),
    creature('tom', 'u-mate', 3),
    creature('lich', DM, 9, { side: ParticipantSide.ENEMY }),
];

const lamp = (x: number): MapLight => ({
    x,
    y: 1,
    radius: 2,
    color: '#fff',
    intensity: 1,
    flicker: 0,
});

const mire: SpellZoneRuntime = {
    casterId: 'lich',
    spellId: 'mire',
    spellName: 'Mire',
    side: 'all',
    centre: { x: 9, y: 1 },
    triggers: {},
};

const map: BattleMapConfig = {
    cols: 20,
    rows: 6,
    background: null,
    opacity: 1,
    blocked: ['3:0', '6:0', '9:0'],
    sightBlocked: ['3:5', '9:5'],
    doors: { '2:4:e': { open: false }, '9:4:e': { open: false, locked: true } },
    terrain: {
        '1:1': { kind: 'difficult' },
        '6:1': { kind: 'wall' },
        '9:1': { kind: 'difficult', zoneId: 'mire' },
    },
    spellZones: { mire },
    lights: [lamp(2), lamp(7), lamp(12)],
};

const library = {
    walls: ['2:2:e', '5:2:e', '9:2:e', '1:0:e', '4:0:e', '11:0:e', '13:0:e'],
    bars: ['2:3:e', '9:3:e', '12:0:e'],
};

const eyeAt = (x: number) => ({
    eye: {
        casterId: 'mira',
        spellId: 'eye',
        spellName: 'Arcane Eye',
        kind: 'sight' as const,
        anchor: { cell: { x, y: 3 } },
        radius: 2,
        untilRound: 9,
    },
});

const run = (end: number): RevealedRun[] =>
    Array.from({ length: 6 }, (_, y) => [y, 0, end]);

const under = (
    mode: FogMode,
    end = 6,
    over: Partial<BattleMapState> = {}
): BattleMapState => ({
    removedEdges: ['1:0:e', '13:0:e'],
    doors: {},
    ...over,
    fog: { mode, revealed: run(end), visionRadius: 3 },
});

const at = (mapState: BattleMapState, over: Partial<State> = {}): State => ({
    map,
    ps,
    mapState,
    library,
    ...over,
});

const closed = at(under('reveal'));

const opened = at(under('reveal', 10));

/** Nothing beyond the open cells and their rim */
const FAR = /"(9|1\d):|"x":1\d|Mire|"locked"/;

const sorted = (value: BattleScene | 'refetch') =>
    JSON.parse(JSON.stringify(value), (_key, v: unknown) =>
        Array.isArray(v) && v.every((x) => typeof x === 'string')
            ? [...v].sort()
            : v
    ) as BattleScene;

const mapPart = (frame: unknown) => {
    const { scene } = frame as ClientBattleDelta;

    const {
        status: _status,
        round: _round,
        turnIndex: _turn,
        pendingChoice: _choice,
        ...rest
    } = scene;

    return rest;
};

function expectInStep(step: ReturnType<typeof mutate>) {
    for (const sent of [step.frame, step.answer('u-me')])
        expect(sorted(step.merged(ME, sent)).map).toEqual(
            sorted(step.fresh(ME)).map
        );

    expect(sorted(step.merged(MASTER, step.dm)).map).toEqual(
        sorted(step.fresh(MASTER)).map
    );
}

describe('what stands under a fog the DM opens by hand', () => {
    it('GET: a player gets what is open, the DM all of it', () => {
        const scene = get(closed, ME);

        expect(scene.map).toMatchObject({
            blocked: ['3:0', '6:0'],
            sightBlocked: ['3:5'],
            walls: ['2:2:e', '5:2:e', '4:0:e'],
            bars: ['2:3:e'],
            doors: { '2:4:e': { open: false } },
            terrain: { '1:1': { kind: 'difficult' }, '6:1': { kind: 'wall' } },
            lights: [lamp(2), lamp(7)],
        });
        expect(JSON.stringify([scene.map, scene.mapState])).not.toMatch(FAR);

        const whole = get(closed, MASTER);

        expect(whole.map).toMatchObject({
            blocked: map.blocked,
            lights: map.lights,
        });
        expect(whole.mapState).toEqual(closed.mapState);
    });

    it('GET: the browser has nothing left to take out', () => {
        for (const state of [
            closed,
            opened,
            at(under('reveal'), { map: { ...map, sensors: eyeAt(9) } }),
        ]) {
            const seen = get(state, ME);

            const shown = seen.map as BattleMapConfig;

            const { visible } = fogSightOfPlayers(
                {
                    map: shown,
                    fog: seen.mapState?.fog,
                    dmUserIds: null,
                    cellFeet: 5,
                },
                seen.initiativeOrder
            );

            const cells = visible ?? new Set<string>();

            // the walls that stop the eye stand by the cells it sees, so the browser counts the same cells without the rest
            expect(cells).toEqual(
                fogSightOfPlayers(
                    {
                        map: {
                            ...state.map,
                            walls: library.walls,
                        },
                        fog: state.mapState?.fog,
                        dmUserIds: [DM],
                        cellFeet: 5,
                    },
                    ps
                ).visible
            );

            expect(
                knownMap(withoutUnseenHazards(shown, cells), {
                    cells,
                    rim: true,
                    keepZones: zonesOfPlayers(
                        shown,
                        seen.initiativeOrder,
                        null
                    ),
                })
            ).toBe(shown);
        }
    });

    it('a stroke of the brush sends what it opened, and takes back what it closed', () => {
        const open = mutate(closed, opened);

        expect(mapPart(open.frame)).toEqual({
            blocked: { add: ['9:0'], remove: [] },
            sightBlocked: { add: ['9:5'], remove: [] },
            walls: { add: ['9:2:e'], remove: [] },
            bars: { add: ['9:3:e'], remove: [] },
            doors: { set: { '9:4:e': { open: false } } },
            terrain: {
                set: [
                    {
                        cell: { kind: 'difficult', zoneId: 'mire' },
                        keys: ['9:1'],
                    },
                ],
            },
            spellZones: { set: { mire } },
            mapState: open.delta.scene.mapState,
        });
        expect(open.dm).toEqual(open.delta);
        expectInStep(open);

        const close = mutate(opened, closed);

        expect(mapPart(close.frame)).toMatchObject({
            blocked: { add: [], remove: ['9:0'] },
            walls: { add: [], remove: ['9:2:e'] },
            doors: { removed: ['9:4:e'] },
            terrain: { removed: ['9:1'] },
        });
        expectInStep(close);
    });

    it('the eye of a hero opens the walls around it, and takes them along', () => {
        const eyed = (x: number) =>
            at(under('reveal'), { map: { ...map, sensors: eyeAt(x) } });

        const appears = mutate(closed, eyed(9));

        expect(mapPart(appears.frame)).toMatchObject({
            sensors: { set: eyeAt(9) },
            walls: { add: ['9:2:e'], remove: [] },
            doors: { set: { '9:4:e': { open: false } } },
        });
        expectInStep(appears);

        const leaves = mutate(eyed(9), eyed(15));

        expect(mapPart(leaves.frame)).toMatchObject({
            walls: { add: [], remove: ['9:2:e'] },
            doors: { removed: ['9:4:e'] },
        });
        expectInStep(leaves);
    });

    it('a step tells nothing of the map', () => {
        const { spellZones: _zones, ...plain } = map;

        for (const over of [map, plain]) {
            const step = mutate(
                at(under('reveal'), { map: over }),
                at(under('reveal'), {
                    map: over,
                    ps: [ps[0], creature('tom', 'u-mate', 4), ps[2]],
                })
            );

            expect(mapPart(step.frame)).toEqual({});
            expectInStep(step);
        }
    });

    it('the lamps change only when the light of one gets in or out', () => {
        const open = mutate(closed, at(under('reveal', 12)));

        expect(mapPart(open.frame)).toMatchObject({
            lamps: { add: [[2, lamp(12)]], remove: [] },
        });
        expect(mapPart(open.frame)).not.toHaveProperty('lights');
        expectInStep(open);

        const close = mutate(at(under('reveal', 12)), at(under('reveal', 3)));

        expect(mapPart(close.frame)).toMatchObject({
            lamps: { add: [], remove: [1, 2] },
        });
        expectInStep(close);

        const back = mutate(
            at(under('reveal'), {
                map: { ...map, lights: [lamp(7), lamp(2)] },
            }),
            closed
        );

        expect(mapPart(back.frame)).toMatchObject({
            lights: [lamp(2), lamp(7)],
        });
        expectInStep(back);
    });

    it('a stroke never costs more than what it opens, however much is open already', () => {
        const wide = {
            ...map,
            cols: 60,
            rows: 40,
            blocked: Array.from({ length: 2400 }, (_, i) => i)
                .filter((i) => i % 3 === 0)
                .map((i) => `${i % 60}:${Math.floor(i / 60)}`),
        };

        const openTo = (end: number) =>
            at(
                {
                    ...under('reveal'),
                    fog: {
                        mode: 'reveal',
                        revealed: Array.from({ length: 40 }, (_, y) => [
                            y,
                            0,
                            end,
                        ]),
                        visionRadius: 3,
                    },
                },
                { map: wide }
            );

        const bytes = (value: unknown) => JSON.stringify(value).length;

        // over 400 cells in one stroke, 300 more were open before it
        const open = mutate(openTo(24), openTo(60));

        expect(mapPart(open.frame)).not.toHaveProperty('map');
        expect(bytes(mapPart(open.frame))).toBeLessThan(
            bytes(open.fresh(ME).map) / 1.3
        );
        expectInStep(open);

        // taking back nearly all of it is told by the little that is left
        const close = mutate(openTo(60), openTo(0));

        expect(bytes(close.frame)).toBeLessThan(1500);
        expectInStep(close);
    });

    it('a zone whose caster passes to a player appears, though nothing else moved', () => {
        const theirs = ps.map((p) =>
            p.basicInfo.id === 'lich'
                ? {
                      ...p,
                      basicInfo: { ...p.basicInfo, controlledBy: 'u-mate' },
                  }
                : p
        );

        const step = mutate(closed, at(under('reveal'), { ps: theirs }));

        expect(mapPart(step.frame)).toHaveProperty('spellZones');
        expectInStep(step);
    });

    it('a door that opens under the fog tells nothing, and stands open once it is seen', () => {
        const ajar = { '9:4:e': { open: true } };

        const step = mutate(closed, at(under('reveal', 6, { doors: ajar })));

        expect(mapPart(step.frame)).toEqual({});
        expect(mapPart(step.answer('u-me'))).toEqual({});
        expect(mapPart(step.dm)).toEqual({ mapState: { doors: ajar } });
        expectInStep(step);

        const seen = mutate(
            at(under('reveal', 6, { doors: ajar })),
            at(under('reveal', 10, { doors: ajar }))
        );

        expect(mapPart(seen.frame)).toMatchObject({ doors: { set: ajar } });
        expectInStep(seen);
    });

    it('a door in sight opens for everybody', () => {
        const step = mutate(
            closed,
            at(under('reveal', 6, { doors: { '2:4:e': { open: true } } }))
        );

        expect(mapPart(step.frame)).toEqual({
            doors: { set: { '2:4:e': { open: true } } },
        });
        expectInStep(step);
    });

    it.each([
        ['11:0:e', {}],
        ['4:0:e', { walls: { add: [], remove: ['4:0:e'] } }],
    ])('the wall %s the DM takes away', (edge, told) => {
        const removedEdges = ['1:0:e', '13:0:e', edge];

        const step = mutate(closed, at(under('reveal', 6, { removedEdges })));

        expect(mapPart(step.frame)).toEqual(told);
        expectInStep(step);
        expectInStep(mutate(at(under('reveal', 6, { removedEdges })), closed));
    });

    it.each([
        ['14:4', {}],
        ['4:4', { blocked: { add: ['4:4'], remove: [] } }],
    ])('the cell %s the DM blocks', (cell, told) => {
        const step = mutate(
            closed,
            at(under('reveal'), {
                map: { ...map, blocked: [...(map.blocked ?? []), cell] },
            })
        );

        expect(mapPart(step.frame)).toEqual(told);
        expectInStep(step);
    });

    it('a change of the whole map still goes cut', () => {
        const step = mutate(
            closed,
            at(under('reveal'), { map: { ...map, ambientLight: 'dim' } })
        );

        expect(JSON.stringify(step.frame)).not.toMatch(FAR);
        expect(JSON.stringify(step.answer('u-me'))).not.toMatch(FAR);
        expectInStep(step);
    });

    it.each<[FogMode, FogMode]>([
        ['off', 'reveal'],
        ['reveal', 'vision'],
    ])(
        'the fog goes from %s to %s: a player reads the scene again',
        (from, to) => {
            const step = mutate(at(under(from)), at(under(to)));

            expect(step.frame).toMatchObject({ refetch: true });
            expect(step.dm).toEqual(step.delta);
            expect(
                JSON.stringify(
                    mutate(at(under('off')), closed).answer('u-me').scene.map
                )
            ).not.toMatch(FAR);
        }
    );

    it.each<FogMode>(['off', 'vision'])(
        'under the fog "%s" the browser counts with the whole map',
        (mode) => {
            const state = at(under(mode));

            const scene = get(state, ME);

            expect(scene.map).toMatchObject({
                blocked: map.blocked,
                sightBlocked: map.sightBlocked,
                lights: map.lights,
                doors: { '2:4:e': { open: false }, '9:4:e': { open: false } },
            });
            expect(scene.map).not.toHaveProperty('walls');
            expect(scene.mapState).toEqual(state.mapState);

            const ajar = { '9:4:e': { open: true } };

            const step = mutate(state, at(under(mode, 6, { doors: ajar })));

            expect(mapPart(step.frame)).toEqual({ mapState: { doors: ajar } });
        }
    );
});
