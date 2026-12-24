import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/public';

import type { TurnStateReset } from '@/lib/utils/rules/systems/types';

export const wfrpResetMagicState: TurnStateReset = (p, scope) => {
    if (scope !== 'turn') return p;

    const { noMagicThisTurn, channelledNow, lastCast } = wfrpState(p);

    return noMagicThisTurn || channelledNow || lastCast
        ? withWfrpState(p, {
              noMagicThisTurn: undefined,
              channelledNow: undefined,
              lastCast: undefined,
          })
        : p;
};
