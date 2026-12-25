import type { AttackModSource } from './types';

import {
    cellFeetOf,
    darknessOver,
    hasLightData,
    hasSenseOf,
    isOnMap,
    sightEnvOf,
} from '@/lib/utils/battle/kit';

/** Fighting a target in darkness is at Disadvantage (p130) unless the attacker sees in the dark; maps without light data stay bright */
export const lightMods: AttackModSource = ({ ctx }) => {
    const { attacker, target, map, participants } = ctx;

    if (!hasLightData(map) || !isOnMap(target)) return [];

    const env = sightEnvOf(map, participants, cellFeetOf(ctx.rules));

    const darkness = darknessOver(env, target);

    const sees =
        !darkness ||
        hasSenseOf(
            env,
            attacker,
            target,
            darkness === 'magical'
                ? ['blindsight', 'truesight']
                : ['blindsight', 'truesight', 'darkvision']
        );

    return sees ? [] : [{ key: 'darkness', sl: 0, disadvantage: 1 }];
};
