import { magicState, withMagicState } from '@/systems/wfrpmagic/rules/state';

import type { TurnStateReset } from '@/lib/utils/rules/systems/types';

export const wfrpResetMagicState: TurnStateReset = (p, scope) => {
    if (scope !== 'turn') return p;

    const { noMagicThisTurn, channelledNow, lastCast } = magicState(p);

    return noMagicThisTurn || channelledNow || lastCast
        ? withMagicState(p, {
              noMagicThisTurn: undefined,
              channelledNow: undefined,
              lastCast: undefined,
          })
        : p;
};
