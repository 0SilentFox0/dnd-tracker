import type { AttackModSource } from './types';

import {
    cellFeetOf,
    cellKey,
    cellsOf,
    gridOf,
    hasLightData,
    hasSenseOf,
    isOnMap,
    lightAt,
    sightEnvOf,
} from '@/lib/utils/battle/kit';

/** Fighting a target in darkness is at Disadvantage (p130) unless the attacker sees in the dark; maps without light data stay bright */
export const lightMods: AttackModSource = ({ ctx }) => {
    const { attacker, target, map, participants } = ctx;

    if (!hasLightData(map) || !isOnMap(target)) return [];

    const env = sightEnvOf(map, participants, cellFeetOf(ctx.rules));

    const grid = gridOf(map);

    const readings = cellsOf(target, grid).map((c) =>
        lightAt(map, env.emitters ?? [], cellKey(c), env.cellFeet)
    );

    if (!readings.every((r) => r.level === 'darkness')) return [];

    const magical = readings.every((r) => r.magical);

    const sees = hasSenseOf(
        env,
        attacker,
        target,
        magical
            ? ['blindsight', 'truesight']
            : ['blindsight', 'truesight', 'darkvision']
    );

    return sees ? [] : [{ key: 'darkness', sl: 0, disadvantage: 1 }];
};
