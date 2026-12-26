import {
    type SessionPowerOffer,
    sessionPowerOffers,
    usablePower,
} from '../percentile/session-power';
import type { WfrpTestRef } from '../percentile/test-bonus';
import { wfrpState } from '../state';
import type { WfrpSheetExtra } from './types';

import { ContentError } from '@/lib/utils/systems-kit/rules';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { fateLeftOf } from '@/systems/wfrp/rules/combat/crit/fate';
import type { FortuneInput } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { cannotSpendFortune } from '@/systems/wfrp/rules/percentile/fortune/no-fortune';
import type { BattleParticipant } from '@/types/battle';

export interface SpendsLeft {
    fortune: number;
    fate: number;
}

/** The once-per-session power the player names; 409 when it is spent or does not fit the test */
export function powerToSpend(
    participant: BattleParticipant,
    key: string | undefined,
    ref: WfrpTestRef
): SessionPowerOffer | undefined {
    if (!key) return undefined;

    const used = wfrpState(participant).sessionUsed ?? [];

    const power = usablePower(sessionPowerOffers(participant), key, ref, used);

    if (!power)
        throw new ContentError(
            used.includes(key)
                ? WFRP_ERRORS.POWER_USED
                : WFRP_ERRORS.POWER_UNAVAILABLE,
            409
        );

    return power;
}

/** What is left before the spend; 409 when there is nothing to spend */
export function fortuneToSpend(
    participant: BattleParticipant,
    spend: WfrpSheetExtra['fortune']
): SpendsLeft {
    if (!spend) return { fortune: 0, fate: 0 };

    const left = {
        fortune: wfrpState(participant).fortune ?? 0,
        fate: fateLeftOf(participant),
    };

    if (spend === 'notFail') {
        if (left.fate < 1) throw new ContentError(WFRP_ERRORS.NO_FATE, 409);
    } else if (left.fortune < 1 || cannotSpendFortune(participant))
        throw new ContentError(WFRP_ERRORS.NO_FORTUNE, 409);

    return left;
}

export function fortuneInputOf(
    extra: WfrpSheetExtra,
    fortuneLeft: number
): FortuneInput | undefined {
    const spend = extra.fortune;

    if (spend === 'advantage') return { kind: 'sl' };

    if (!spend) return undefined;

    return {
        kind: spend,
        rerolls: Math.min(extra.rerolls ?? 1, fortuneLeft),
        ...(spend === 'notFail' && extra.critical && { critical: true }),
    };
}
