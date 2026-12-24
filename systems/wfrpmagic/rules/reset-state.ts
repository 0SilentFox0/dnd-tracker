import { wfrpState, withWfrpState } from '../state';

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
