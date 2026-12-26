import { fortuneMax } from './characteristics/keys';
import { sessionUsedOf } from './percentile/session-power';
import { editionOf } from './edition';
import { PARTICIPANT_SLOT } from './slots';
import { wfrpState, withWfrpState } from './state';

import { findParticipant, replaceParticipant } from '@/lib/utils/battle/kit';
import type {
    PersistPart,
    StoredPart,
    TurnHook,
    TurnStateReset,
    TurnSubjectCtx,
} from '@/lib/utils/rules/systems/types';
import { poolValue } from '@/lib/utils/systems-kit/hero';
import { expireFortune } from '@/systems/wfrp/rules/percentile/fortune/temp';

/** Fortune: the saved value, else its maximum; Fate: only once spent (absent = the characteristic) */
export const wfrpFromStored: StoredPart = (p, { stored }) => {
    const chars = PARTICIPANT_SLOT.read(p.abilities.system)?.characteristics;

    const fortune =
        poolValue(stored.resources, 'fortune') ?? (chars && fortuneMax(chars));

    const fate = poolValue(stored.resources, 'fate');

    const sin = poolValue(stored.resources, 'sin');

    const sessionUsed = sessionUsedOf(stored.resources);

    if (
        fortune === undefined &&
        sin === undefined &&
        fate === undefined &&
        sessionUsed.length === 0
    )
        return p;

    return withWfrpState(p, {
        ...(fortune !== undefined && { fortune }),
        ...(fate !== undefined && { fate }),
        ...(sin !== undefined && { sin }),
        ...(sessionUsed.length > 0 && { sessionUsed }),
    });
};

export const wfrpPersist: PersistPart = ({ participant }, acc) => {
    const settled =
        expireFortune(participant, Number.POSITIVE_INFINITY) ?? participant;

    return {
        resources: {
            ...acc.resources,
            fortune:
                wfrpState(settled).fortune ??
                poolValue(acc.resources, 'fortune'),
            fate: wfrpState(settled).fate ?? poolValue(acc.resources, 'fate'),
        },
    };
};

export const wfrpResetState: TurnStateReset = (p, scope) => {
    if (scope !== 'turn') return p;

    const {
        conditionTests,
        momentumAttack,
        lastHand,
        moveMode,
        meleeHit,
        defensive,
        breathRoll,
    } = wfrpState(p);

    return conditionTests ||
        momentumAttack ||
        lastHand ||
        moveMode ||
        meleeHit ||
        defensive ||
        breathRoll
        ? withWfrpState(p, {
              conditionTests: undefined,
              momentumAttack: undefined,
              lastHand: undefined,
              moveMode: undefined,
              meleeHit: undefined,
              defensive: undefined,
              breathRoll: undefined,
          })
        : p;
};

/** Same-hand and Charge blocks belong to the owner's turn: they must not leak into off-turn strikes (p164, p167) */
export const wfrpEndTurnState: TurnHook<TurnSubjectCtx> = ({
    participants,
    id,
    rules,
}) => {
    const found = findParticipant(participants, id);

    if (!found) return { participants, messages: [] };

    const p = wfrpState(found).gateFailed
        ? withWfrpState(found, { gateFailed: undefined })
        : found;

    const keep = () => ({
        participants:
            p === found ? participants : replaceParticipant(participants, p),
        messages: [],
    });

    if (editionOf(rules).momentumModel !== 'participant') return keep();

    const { momentumAttack, lastHand, moveMode, meleeHit, breathRoll } =
        wfrpState(p);

    if (!momentumAttack && !lastHand && !moveMode && !meleeHit && !breathRoll)
        return keep();

    return {
        participants: replaceParticipant(
            participants,
            withWfrpState(p, {
                momentumAttack: undefined,
                lastHand: undefined,
                moveMode: undefined,
                meleeHit: undefined,
                breathRoll: undefined,
            })
        ),
        messages: [],
    };
};
