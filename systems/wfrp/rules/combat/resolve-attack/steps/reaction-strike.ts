import { value } from '../../../characteristics/derive';
import { selfTest } from '../../../percentile/psych-test';
import { wfrpState } from '../../../state';
import { hasTalent } from '../../../traits/talents';
import { participantChars } from '../../participant';
import type { AttackSetup } from '../setup';

import { textRef } from '@/lib/utils/battle/kit';
import type { ResolvedAttack } from '@/lib/utils/rules/systems/types';
import {
    hasMarker,
    REACTION_PENDING,
    REACTION_SPENT,
    withReactionMarker,
} from '@/systems/wfrp/rules/combat/maneuvers/reaction-markers';

/** Reaction Strike: a Charge at the bearer calls for a Challenging Initiative test, once per round; a pass queues a free blow that follows the charger's attack */
export function withReactionStrike(
    s: AttackSetup,
    r: ResolvedAttack
): ResolvedAttack {
    const { attacker, target, rng, participants, round } = s.ctx;

    if (
        s.gear !== 'canon' ||
        wfrpState(attacker).moveMode !== 'charge' ||
        !hasTalent(target, 'reactionStrike') ||
        hasMarker(target, REACTION_SPENT)
    )
        return r;

    const test = selfTest(
        target,
        s.edition,
        rng,
        value(participantChars(target), 'i'),
        undefined,
        { characteristic: 'i' },
        participants
    );

    const at = round ?? 0;

    return {
        ...r,
        targetUpdate: (p) => {
            const spent = withReactionMarker(
                r.targetUpdate?.(p) ?? p,
                REACTION_SPENT,
                at
            );

            return test.passed
                ? withReactionMarker(spent, REACTION_PENDING, at)
                : spent;
        },
        lines: [
            ...r.lines,
            textRef(
                test.passed
                    ? 'battleWfrp.log.reactionStrikeWin'
                    : 'battleWfrp.log.reactionStrikeLose',
                {
                    name: target.basicInfo.name,
                    attacker: attacker.basicInfo.name,
                    sl: test.t.sl,
                }
            ),
        ],
    };
}
