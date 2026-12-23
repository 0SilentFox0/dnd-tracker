import { fakeScene } from './fake-scene';

import type { BattleParticipant } from '@/types/battle';
import type { FogMode, GridPoint } from '@/types/battle-grid';

const MAP = { cols: 10, rows: 10, background: null, opacity: 0.3 };

export interface FogCase {
    isDM?: boolean;
    map?: typeof MAP | null;
    fog?: FogMode;
    foeAt?: GridPoint;
}

/** Cases in which the enemy stays a target; an empty `FogCase` hides it */
export const SEEN_CASES: [string, FogCase][] = [
    ['it stands in sight', { foeAt: { x: 4, y: 3 } }],
    ['the DM looks', { isDM: true }],
    ['there is no map', { map: null }],
    ['the fog is off', { fog: 'off' }],
];

const put = (p: BattleParticipant, position?: GridPoint) => ({
    ...p,
    battleData: { ...p.battleData, position },
});

/** A player's scene: an enemy in the fog comes without its cell */
export function fogScene(
    { isDM = false, map = MAP, fog = 'vision', foeAt }: FogCase,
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

    const foe = put(prepare(scene.gob), foeAt);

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
