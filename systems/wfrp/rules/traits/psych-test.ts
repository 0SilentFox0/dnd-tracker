import { skillTarget, value } from '../characteristics/derive';
import { participantChars } from '../combat/participant';
import { conditionLevel } from '../conditions/levels';
import { selfSlMod, selfTestMod } from '../conditions/test-mod';
import type { EditionProfile } from '../edition';
import { resolvePercentileTest } from '../percentile';
import { resolveModeSources } from '../percentile/advantage';
import {
    COOL_REF,
    wfrpTestBonus,
    type WfrpTestRef,
} from '../percentile/test-bonus';
import { wfrpState } from '../state';
import { isAfraid } from './fear';
import { hasTalent } from './talents';

import { inPlay } from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type { BattleParticipant } from '@/types/battle';

export const coolTarget = (p: BattleParticipant): number => {
    const c = participantChars(p);

    return skillTarget(c, 'cool')?.target ?? value(c, 'wp');
};

/** War Leader (p128): an ally lifted by the leader's Leadership tests Fear with it, while the leader is up, not Broken and not Afraid */
export function fearTestBase(
    p: BattleParticipant,
    field: readonly BattleParticipant[]
): number {
    const leader = field.find(
        (o) => o.basicInfo.id === wfrpState(p).fearTestBy
    );

    const leadership =
        leader &&
        hasTalent(leader, 'warLeader') &&
        inPlay(leader) &&
        conditionLevel(leader, 'broken') === 0 &&
        !isAfraid(leader)
            ? skillTarget(participantChars(leader), 'leadership')?.target
            : undefined;

    return leadership ?? coolTarget(p);
}

export const willTarget = (p: BattleParticipant): number =>
    value(participantChars(p), 'wp');

export const isSuccess = (outcome: string): boolean =>
    outcome === 'success' || outcome === 'critical';

/** A canon test of the participant's own characteristic: conditions shift the target and the SL */
export function selfTest(
    p: BattleParticipant,
    edition: EditionProfile,
    rng: Rng,
    base: number = coolTarget(p),
    presetRoll?: number,
    ref: WfrpTestRef = COOL_REF,
    field?: BattleParticipant[]
) {
    const target = base + selfTestMod(p, 'test', edition);

    const bonus = wfrpTestBonus(field ?? [p], p.basicInfo.id, ref);

    const modeOf = resolveModeSources(bonus.modes);

    const t = resolvePercentileTest({
        target,
        rng,
        slModel: edition.slModel,
        slModifier: selfSlMod(p, edition) + bonus.sl + modeOf.slMod,
        mode: modeOf.mode,
        presetRoll,
    });

    return { t, target, passed: isSuccess(t.outcome) };
}
