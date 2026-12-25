import { fakeScene } from './fake-scene';

import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, FogMode, GridPoint } from '@/types/battle-grid';

const MAP: BattleMapConfig = {
    cols: 10,
    rows: 10,
    background: null,
    opacity: 0.3,
};

export const DARK_MAP: BattleMapConfig = { ...MAP, ambientLight: 'darkness' };

export interface FogCase {
    isDM?: boolean;
    map?: BattleMapConfig | null;
    fog?: FogMode;
    foeAt?: GridPoint;
    invisible?: boolean;
}

/** Cases in which the enemy stays a target; an empty `FogCase` hides it in the fog, `DARK_MAP` with the fog off in the dark */
export const SEEN_CASES: [string, FogCase][] = [
    ['it stands in sight', { foeAt: { x: 4, y: 3 } }],
    ['the DM looks', { isDM: true }],
    ['there is no map', { map: null }],
    ['the fog is off', { fog: 'off', foeAt: { x: 4, y: 4 } }],
    ['it found no room on a bright map', { fog: 'off' }],
    ['it is invisible', { fog: 'off', invisible: true }],
];

const VEIL = [
    makeEffect('veil', { effects: [{ type: 'invisible', value: 0 }] }),
];

const put = (p: BattleParticipant, position?: GridPoint) => ({
    ...p,
    battleData: { ...p.battleData, position },
});

/** A player's scene: an enemy nobody of the party sees comes without its cell */
export function fogScene(
    { isDM = false, map = MAP, fog = 'vision', foeAt, invisible }: FogCase,
    {
        system,
        prepare = (p) => p,
    }: {
        system?: string;
        prepare?: (p: BattleParticipant) => BattleParticipant;
    } = {}
) {
    const scene = fakeScene({ isDM, map, system });

    const { value } = scene;

    const me = put(prepare(scene.me), { x: 3, y: 3 });

    const placed = put(prepare(scene.gob), foeAt);

    const foe = invisible
        ? {
              ...placed,
              battleData: { ...placed.battleData, activeEffects: VEIL },
          }
        : placed;

    value.battle = {
        ...value.battle,
        mapState: {
            removedEdges: [],
            doors: {},
            fog: { mode: fog, revealed: [], visionRadius: 3 },
        },
        initiativeOrder: [me, foe],
    };
    value.turn = { ...value.turn, current: me };
    value.roster = { ...value.roster, allies: [me], enemies: [foe] };

    return { ...scene, me, foe };
}
