import { participantStats } from '../combat/participant';
import { selfModes, selfSlMod } from '../conditions/test-mod';
import type { EditionProfile } from '../edition';
import { resolveModeSources } from '../percentile/advantage';
import { DIFFICULTY_SL, type DifficultyKey } from '../percentile/difficulty';
import {
    type SessionPowerOffer,
    softenerOf,
} from '../percentile/session-power';
import {
    difficultyStepSl,
    wfrpTestBonus,
    type WfrpTestRef,
} from '../percentile/test-bonus';
import type { WfrpTestBody } from './body';

import type { BattleParticipant } from '@/types/battle';

export function sheetModifiers({
    participant,
    body,
    ref,
    power,
    edge,
    edition,
}: {
    participant: BattleParticipant;
    body: WfrpTestBody;
    ref: WfrpTestRef;
    power: SessionPowerOffer | undefined;
    /** Fortune spent on Advantage */
    edge: boolean;
    edition: EditionProfile;
}) {
    const skill = 'skill' in body ? body.skill : undefined;

    const difficulty: DifficultyKey = body.difficulty ?? 'challenging';

    const soft = softenerOf(power);

    const bonus = wfrpTestBonus([participant], participant?.basicInfo?.id, ref);

    const reverse = edition.advantageModel === 'reverse';

    const modeOf = resolveModeSources({
        advantage: (edge && reverse ? 1 : 0) + (bonus.modes.advantage ?? 0),
        disadvantage:
            power?.power === 'ignoreNegatives'
                ? 0
                : (selfModes(participant, 'test', edition, skill)
                      .disadvantage ?? 0) + (bonus.modes.disadvantage ?? 0),
    });

    const penalty =
        skill !== undefined && participant.abilities
            ? (participantStats(participant)?.testPenalty?.[skill] ?? 0)
            : 0;

    return {
        difficulty,
        mode: modeOf.mode,
        unitsSl: bonus.unitsSl,
        slModifier:
            soft(DIFFICULTY_SL[difficulty]) +
            soft(selfSlMod(participant, edition)) +
            (edge && !reverse ? 1 : 0) +
            soft(modeOf.slMod) +
            soft(bonus.sl) +
            soft(difficultyStepSl(difficulty, bonus.difficultyStep)) +
            soft(penalty),
    };
}
