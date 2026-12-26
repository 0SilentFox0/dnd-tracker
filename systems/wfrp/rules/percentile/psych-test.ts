import { skillTarget, value } from '../characteristics/derive';
import { participantChars } from '../combat/participant';
import { selfSlMod, selfTestMod } from '../conditions/test-mod';
import type { EditionProfile } from '../edition';
import { resolveModeSources } from './advantage';
import { resolvePercentileTest } from './resolve';
import {
    bonusSlOf,
    COOL_REF,
    wfrpTestBonus,
    type WfrpTestRef,
} from './test-bonus';

import type { Rng } from '@/lib/utils/common/rng';
import type { BattleParticipant } from '@/types/battle';

export const coolTarget = (p: BattleParticipant): number => {
    const c = participantChars(p);

    return skillTarget(c, 'cool')?.target ?? value(c, 'wp');
};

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
        slModifier: selfSlMod(p, edition) + bonusSlOf(bonus) + modeOf.slMod,
        unitsSl: bonus.unitsSl,
        mode: modeOf.mode,
        presetRoll,
    });

    return { t, target, passed: isSuccess(t.outcome) };
}
