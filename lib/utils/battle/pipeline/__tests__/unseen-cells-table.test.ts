import { describe, expect, it } from 'vitest';

import { creature, DM, get, mutate, type State } from './helpers/secrets';

import { ParticipantSide } from '@/lib/constants/battle';
import { partySightOf } from '@/lib/utils/battle/fog/party-sight';
import { composeEffectiveMap } from '@/lib/utils/battle/map-storage/effective-map';
import { mazeOf } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import type {
    BattleMapConfig,
    BattleMapState,
    FogState,
    SpellZoneRuntime,
    TerrainCell,
} from '@/types/battle/grid';

const ME = { userId: 'u-me' };

const COLS = 20;

const ROWS = 5;

const hero = (x: number) => creature('mira', 'u-me', x);

const lich = (x: number) =>
    creature('lich', DM, x, { side: ParticipantSide.ENEMY });

/** Next to the hero, within the sight of the fog but past the light, and far behind everything */
const XS = [2, 6, 12, 18, 19];

const rowOf = (y: number) => XS.map((x) => `${x}:${y}`);

const ROW = { painted: 0, enemy: 2, party: 4 } as const;

const WALL = Array.from({ length: ROWS }, (_, y) => `4:${y}:e`);

const MAPS = {
    plain: {},
    maze: { maze: mazeOf({ walls: WALL }) },
    'dark maze': { maze: mazeOf({ walls: WALL, dark: true }) },
} satisfies Record<string, Partial<BattleMapConfig>>;

const LIGHTS = {
    bright: {},
    dim: { ambientLight: 'dim' },
    darkness: { ambientLight: 'darkness' },
} satisfies Record<string, Partial<BattleMapConfig>>;

const fogOf = (mode: FogState['mode'], open = false): FogState => ({
    mode,
    revealed: open
        ? Array.from({ length: ROWS }, (_, y) => [y, 0, COLS] as const).map(
              (run) => [...run] as [number, number, number]
          )
        : [],
    visionRadius: 8,
});

const FOGS = {
    off: fogOf('off'),
    vision: fogOf('vision'),
    'reveal closed': fogOf('reveal'),
    'reveal opened': fogOf('reveal', true),
};

const zone = (casterId: string): SpellZoneRuntime => ({
    casterId,
    spellId: 's',
    spellName: 'Fog',
    side: 'enemies',
    triggers: {},
});

const cellsAt = (keys: string[], cell: TerrainCell) =>
    Object.fromEntries(keys.map((k) => [k, cell]));

const mapOf = (over: Partial<BattleMapConfig>): BattleMapConfig => ({
    cols: COLS,
    rows: ROWS,
    background: null,
    opacity: 1,
    terrain: {
        ...cellsAt(rowOf(ROW.painted), {
            kind: 'hazard',
            damage: { dice: '1d6', type: 'fire' },
        }),
        ...cellsAt(rowOf(ROW.enemy), { kind: 'difficult', zoneId: 'theirs' }),
        ...cellsAt(rowOf(ROW.party), { kind: 'difficult', zoneId: 'ours' }),
    },
    spellZones: { theirs: zone('lich'), ours: zone('mira') },
    ...over,
});

const TABLE = Object.entries(MAPS).flatMap(([mapName, map]) =>
    Object.entries(LIGHTS).flatMap(([lightName, light]) =>
        Object.entries(FOGS)
            // a mode owns its own visibility: the fog of the battle is off on it
            .filter(([fogName]) => mapName === 'plain' || fogName === 'off')
            .map(
                ([fogName, fog]) =>
                    [
                        `${mapName}, ${lightName}, ${fogName}`,
                        mapOf({ ...map, ...light } as Partial<BattleMapConfig>),
                        fog,
                    ] as const
            )
    )
);

const stateOf = (map: BattleMapConfig, fog: FogState, x = 1): State => ({
    ps: [hero(x), lich(18)],
    map,
    mapState: { removedEdges: [], doors: {}, fog } as BattleMapState,
});

/** Whether an enemy standing in the cell would be among those the players are sent no place of */
const isHiddenAt = ({ map, mapState }: State, key: string) => {
    const [x, y] = key.split(':').map(Number);

    const probe = lich(x);

    probe.battleData.position = { x, y };

    return partySightOf(
        {
            map: composeEffectiveMap(map, mapState!, undefined),
            fog: mapState?.fog,
            dmUserIds: [DM],
            cellFeet: 5,
        },
        [hero(1), probe]
    ).hiddenIds.has('lich');
};

const keysIn = (
    terrain: Record<string, TerrainCell> | undefined,
    y: number
) => rowOf(y).filter((k) => terrain?.[k]);

describe.each(TABLE)('%s', (_name, map, fog) => {
    const state = stateOf(map, fog);

    const shown = get(state, ME).map?.terrain;

    const known = (y: number) => rowOf(y).filter((k) => !isHiddenAt(state, k));

    it('sends a painted hazard only where an enemy would be seen', () => {
        expect(keysIn(shown, ROW.painted)).toEqual(known(ROW.painted));
    });

    it('sends the zone of an enemy nobody sees only where one would be seen', () => {
        const unseen = isHiddenAt(state, '18:2');

        expect(keysIn(shown, ROW.enemy)).toEqual(
            unseen ? known(ROW.enemy) : expect.any(Array)
        );
    });

    it('keeps the zone of the party whole', () => {
        expect(keysIn(shown, ROW.party)).toEqual(rowOf(ROW.party));
    });

    it.each([
        ['with zones', {}],
        ['with painted cells alone', { spellZones: undefined }],
    ])(
        'leaves a player, after a move of the party, with what a new read says (%s)',
        (_, over) => {
            const after = stateOf({ ...map, ...over }, fog);

            const before = stateOf(after.map, fog, 16);

            const sent = mutate(before, after);

            for (const message of [sent.answer('u-me'), sent.frame]) {
                const cached = sent.merged(ME, message);

                if (cached === 'refetch') continue;

                expect(cached.map?.terrain ?? {}).toEqual(
                    sent.fresh(ME).map?.terrain ?? {}
                );
            }
        }
    );
});
