import { lairStateOf } from './state';

import { isActive,textRef } from '@/lib/utils/battle/kit';
import type { TurnHook, TurnHookCtx } from '@/lib/utils/rules/systems/types';

export const lairRoundStart: TurnHook<TurnHookCtx> = ({ participants }) => ({
    participants,
    messages: participants
        .filter(
            (p) =>
                lairStateOf(p)?.active &&
                isActive(p) &&
                p.battleData.resolvedAbilities.some((a) => a.limits?.lair)
        )
        .map((p) => textRef('lairLog.round', { name: p.basicInfo.name })),
});
