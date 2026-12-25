import { describe, expect, it } from 'vitest';

import { creature, DM, get, mutate, personalOf, type State } from './helpers/secrets';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    withoutDmSensors,
    withoutHiddenZones,
} from '@/lib/utils/battle/spell/hidden-zones';
import type { ClientBattleDelta } from '@/types/api';
import type { BattleAction } from '@/types/battle-actions';
import type {
    BattleMapConfig,
    SpellSensor,
    SpellZoneRuntime,
    TerrainCell,
} from '@/types/battle-grid';

const ME = { userId: 'u-me' };

const MATE = { userId: 'u-mate' };

const lich = creature('lich', DM, 9, { side: ParticipantSide.ENEMY });

const guide = creature('guide', DM, 8);

const ps = [creature('mira', 'u-me', 1), creature('tom', 'u-mate', 3), guide, lich];

const glyph = (
    casterId: string,
    x: number,
    extra: Partial<SpellZoneRuntime> = {}
): SpellZoneRuntime => ({
    casterId,
    spellId: 'glyph',
    spellName: 'Glyph of Warding',
    side: 'enemies',
    centre: { x, y: 4 },
    triggers: { onEnter: { damage: { dice: '5d8', type: 'fire' } } as never },
    hidden: true,
    ...extra,
});

const rune = (zoneId: string): TerrainCell => ({
    kind: 'hazard',
    label: 'Glyph of Warding',
    damage: { dice: '5d8', type: 'fire' },
    zoneId,
});

const mapOf = (
    zones: Record<string, SpellZoneRuntime> = {},
    extra: Partial<BattleMapConfig> = {}
): BattleMapConfig => ({
    cols: 20,
    rows: 6,
    background: null,
    opacity: 1,
    terrain: {
        '0:0': { kind: 'wall' },
        ...Object.fromEntries(
            Object.entries(zones).map(([id, z]) => [
                `${z.centre?.x}:4`,
                rune(id),
            ])
        ),
    },
    ...(Object.keys(zones).length > 0 && { spellZones: zones }),
    ...extra,
});

const at = (map: BattleMapConfig): State => ({ map, ps });

const cast = (actorId: string, x: number): BattleAction =>
    ({
        id: 'e5',
        actionIndex: 5,
        round: 1,
        actorId,
        actorName: actorId,
        actorSide: actorId === 'lich' ? 'enemy' : 'ally',
        actionType: 'spell',
        targets: [],
        hpChanges: [],
        actionDetails: { spellName: 'Glyph of Warding', aimCell: { x, y: 4 } },
        resultText: '',
        timestamp: '2026-01-01',
    }) as unknown as BattleAction;

const { hidden: _hidden, ...found } = glyph('lich', 12);

const STEPS: [string, BattleMapConfig, BattleMapConfig][] = [
    ['is cast', mapOf(), mapOf({ z: glyph('lich', 12) })],
    ['moves', mapOf({ z: glyph('lich', 12) }), mapOf({ z: glyph('lich', 14) })],
    ['is found', mapOf({ z: glyph('lich', 12) }), mapOf({ z: found })],
    ['fires and goes', mapOf({ z: glyph('lich', 12) }), mapOf()],
    ['stays', mapOf({ z: glyph('lich', 12) }), mapOf({ z: glyph('lich', 12) }, { ambientLight: 'dim' })],
];

describe('a hidden zone', () => {
    it.each(['lich', 'guide'])(
        "GET: the zone of the DM's %s goes to the DM alone",
        (caster) => {
            const state = at(mapOf({ z: glyph(caster, 12) }));

            for (const view of [ME, MATE]) {
                const { map } = get(state, view);

                expect(JSON.stringify(map)).not.toMatch(/Glyph|12:4|5d8/);
                expect(map?.terrain).toEqual({ '0:0': { kind: 'wall' } });
            }

            expect(get(state, { isDM: true, userId: DM }).map).toEqual(
                state.map
            );
        }
    );

    it('GET: the controller of the caster sees it, the rest of the party does not', () => {
        const state = at(mapOf({ z: glyph('mira', 12) }));

        expect(get(state, ME).map).toEqual(state.map);
        expect(JSON.stringify(get(state, MATE).map)).not.toContain('Glyph');
    });

    it.each(STEPS)(
        'of an enemy %s: players keep the right map without a reload',
        (step, before, after) => {
            const { frame, answer, merged, fresh, dm } = mutate(
                at(before),
                at(after)
            );

            if (step !== 'is found')
                expect(JSON.stringify([frame, answer('u-me')])).not.toMatch(
                    /Glyph|12:4|14:4|"z"/
                );

            expect(personalOf(frame)).toEqual([]);

            for (const view of [ME, MATE]) {
                expect(merged(view, frame)).toHaveProperty(
                    'map',
                    fresh(view).map
                );
                expect(merged(view, answer(view.userId))).toHaveProperty(
                    'map',
                    fresh(view).map
                );
            }

            expect(merged({ isDM: true, userId: DM }, dm)).toHaveProperty(
                'map',
                after
            );
        }
    );

    it.each(STEPS)(
        "of a player's hero %s: the owner alone gets it, by the own answer or a refetch",
        (step, before, after) => {
            const own = (map: BattleMapConfig): BattleMapConfig =>
                JSON.parse(JSON.stringify(map).replaceAll('lich', 'mira'));

            const { frame, answer, merged, fresh } = mutate(
                at(own(before)),
                at(own(after))
            );

            if (step !== 'is found')
                expect(JSON.stringify([frame, answer('u-mate')])).not.toMatch(
                    /Glyph|12:4|14:4|"z"/
                );

            expect(merged(ME, answer('u-me'))).toHaveProperty(
                'map',
                fresh(ME).map
            );
            expect(merged(MATE, frame)).toHaveProperty('map', fresh(MATE).map);

            const secretMoved = ['is cast', 'moves', 'fires and goes', 'stays'];

            expect(personalOf(frame)).toEqual(
                secretMoved.includes(step) ? ['u-me'] : []
            );

            if (!personalOf(frame).length)
                expect(merged(ME, frame)).toHaveProperty('map', fresh(ME).map);
        }
    );

    it('an action beside a hidden zone asks nobody for a refetch and costs no byte', () => {
        const bare = mapOf();

        const trapped = mapOf({ z: glyph('mira', 12) });

        const walk = ps.map((p) =>
            p === ps[1] ? creature('tom', 'u-mate', 4) : p
        );

        const sizes = [bare, trapped].map((map) => {
            const { frame } = mutate({ map, ps }, { map, ps: walk });

            expect(personalOf(frame)).toEqual([]);

            return JSON.stringify(frame).length;
        });

        expect(sizes[1]).toBe(sizes[0]);
    });

    it.each(['lich', 'guide', 'mira'])(
        'the log of the cast by %s names no cell to who may not see the zone',
        (caster) => {
            const { frame, answer, dm } = mutate(
                at(mapOf()),
                at(mapOf({ z: glyph(caster, 12) })),
                [cast(caster, 12)]
            );

            expect(JSON.stringify(frame)).not.toContain('aimCell');
            expect(JSON.stringify(answer('u-mate'))).not.toContain('aimCell');
            expect(JSON.stringify(answer('u-me')).includes('aimCell')).toBe(
                caster === 'mira'
            );
            expect((dm as ClientBattleDelta).log[0].actionDetails.aimCell).toEqual(
                { x: 12, y: 4 }
            );
        }
    );
});

const eye = (casterId: string, x: number): SpellSensor => ({
    casterId,
    spellId: 'eye',
    spellName: 'Arcane Eye',
    kind: 'sight',
    anchor: { cell: { x, y: 5 } },
    radius: 6,
    untilRound: 9,
    eye: true,
});

const watched = (casterId: string, x: number) =>
    mapOf({}, { sensors: { s: eye(casterId, x) } });

describe("a sensor of the DM's caster", () => {
    it.each(['lich', 'guide'])('GET: the eye of %s goes to the DM alone', (caster) => {
        const state = at(watched(caster, 11));

        expect(get(state, ME).map).toEqual(mapOf());
        expect(get(state, { isDM: true, userId: DM }).map).toEqual(state.map);
    });

    it("GET: the party's own sensors stay, the fog is counted with them", () => {
        const state = at(watched('mira', 11));

        expect(get(state, ME).map).toEqual(state.map);
        expect(get(state, MATE).map).toEqual(state.map);
    });

    it.each([
        ['appears', mapOf(), watched('lich', 11)],
        ['moves', watched('lich', 11), watched('lich', 13)],
        ['ends', watched('lich', 11), mapOf()],
    ])('delta and frame: nothing is said when it %s', (_, before, after) => {
        const { frame, answer, merged, fresh, dm } = mutate(
            at(before),
            at(after)
        );

        for (const sent of [frame, answer('u-me')]) {
            expect(JSON.stringify(sent)).not.toMatch(/sensors|Arcane|"s"/);
            expect(merged(ME, sent)).toHaveProperty('map', fresh(ME).map);
        }

        expect(merged({ isDM: true, userId: DM }, dm)).toHaveProperty(
            'map',
            after
        );
    });

    it('a caster handed over to the DM takes the eye from the party', () => {
        const before = at(watched('mira', 11));

        const charmed = creature('mira', DM, 1);

        const after = { ...before, ps: [charmed, ...ps.slice(1)] };

        const { frame, merged, fresh } = mutate(before, after);

        expect(fresh(MATE).map?.sensors).toBeUndefined();
        expect(merged(MATE, frame)).toHaveProperty('map', fresh(MATE).map);
    });
});

describe('what the client filters would remove', () => {
    it("is not in a player's answer", () => {
        const map = mapOf(
            { a: glyph('lich', 12), b: glyph('tom', 14), c: glyph('mira', 16) },
            { sensors: { s: eye('lich', 11), t: eye('guide', 12), u: eye('tom', 13) } }
        );

        const { map: sent, initiativeOrder } = get(at(map), ME);

        const viewer = { userId: 'u-me', isDM: false };

        expect(sent && withoutHiddenZones(sent, viewer, initiativeOrder)).toBe(
            sent
        );
        expect(sent && withoutDmSensors(sent, viewer, initiativeOrder)).toBe(
            sent
        );
        expect(Object.keys(sent?.spellZones ?? {})).toEqual(['c']);
        expect(Object.keys(sent?.sensors ?? {})).toEqual(['u']);
    });
});
