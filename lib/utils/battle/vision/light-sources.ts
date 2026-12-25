import { lightEmitters } from './emitters';
import type { LightSource } from './light';
import { hasLightData, type LitSightEnv } from './sight';
import { staticLitCells } from './static-lit';

import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

type MapArg = BattleMapConfig | null | undefined;

/** Everything the rules read light from: what creatures carry and the lamps of the map. The torch of a hero is not here, it only shows the way. */
export function lightSourcesOf(
    map: MapArg,
    participants: BattleParticipant[]
): LightSource[] {
    const carried = lightEmitters(participants, map);

    // a lamp is dim light, so it changes nothing where it is not dark
    return map?.ambientLight === 'darkness'
        ? [...carried, { lit: staticLitCells(map) }]
        : carried;
}

/** Env with the light resolved once; skipped on maps without light data. */
export const sightEnvOf = (
    map: MapArg,
    participants: BattleParticipant[],
    cellFeet?: number
): LitSightEnv => ({
    map,
    participants,
    cellFeet,
    emitters: hasLightData(map) ? lightSourcesOf(map, participants) : [],
});

const mentionsInLight = (condition: unknown) =>
    JSON.stringify(condition ?? null).includes('"inLight"');

/** Light for condition evaluation; computed only when the condition reads it. */
export const emittersFor = (
    condition: unknown,
    participants: BattleParticipant[],
    map: MapArg
): { emitters?: LightSource[] } =>
    map && mentionsInLight(condition)
        ? { emitters: lightSourcesOf(map, participants) }
        : {};
