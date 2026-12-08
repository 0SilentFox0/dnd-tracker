import { skillTarget } from '../characteristics/derive';
import { hasMomentum } from '../combat/momentum';
import { participantChars } from '../combat/participant';
import type { EditionProfile } from '../edition';
import { COOL_REF, type WfrpTestRef } from '../percentile/test-bonus';
import { skillDef } from '../skills/catalog';
import { wfrpState, withWfrpState } from '../state';
import { selfTest } from '../traits/psych-test';
import { traitEffects } from '../traits/read';
import { hasTalent } from '../traits/talents';
import type { WfrpConditionKey } from './catalog';

import {
    dynamicTextRef,
    resolvedAbilitiesOf,
    textRef,
} from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

interface GuardInput {
    key: WfrpConditionKey;
    levels: number;
    rng?: Rng;
    edition: EditionProfile;
}

const labelOf = (key: WfrpConditionKey) =>
    dynamicTextRef(`battleWfrp.conditions.${key}.label`);

/** Talent guards run before the levels are clamped: reduce first, then the avoid test */
export function guardCondition(
    p: BattleParticipant,
    { key, levels, rng, edition }: GuardInput
): {
    levels: number;
    avoided: boolean;
    participant: BattleParticipant;
    messages: LogLine[];
} {
    const guards = traitEffects(resolvedAbilitiesOf(p)).flatMap((e) =>
        e.kind === 'wfrpConditionGuard' && e.condition === key ? [e] : []
    );

    const used = wfrpState(p).guardUsed ?? {};

    const reduce = guards
        .filter((g) => g.reduce && (g.per !== 'encounter' || !used[key]))
        .reduce((sum, g) => sum + (g.reduce ?? 0), 0);

    const spendsEncounter = guards.some(
        (g) => g.reduce && g.per === 'encounter' && !used[key]
    );

    const next = spendsEncounter
        ? withWfrpState(p, { guardUsed: { ...used, [key]: true } })
        : p;

    const messages: LogLine[] = [];

    const left = Math.max(levels - reduce, 0);

    if (reduce > 0)
        messages.push(
            textRef('battleWfrp.log.conditionReduced', {
                target: p.basicInfo.name,
                condition: labelOf(key),
                levels: Math.min(reduce, levels),
            })
        );

    if (left === 0)
        return { levels: 0, avoided: true, participant: next, messages };

    const test = rng
        ? guards.find((g) => g.testSkill && skillDef(g.testSkill))
        : undefined;

    if (rng && test?.testSkill) {
        const base = skillTarget(participantChars(next), test.testSkill);

        const ref: WfrpTestRef = {
            skill: test.testSkill,
            characteristic: base?.characteristic ?? 'wp',
        };

        if (
            base &&
            selfTest(next, edition, rng, base.target, undefined, ref).passed
        ) {
            messages.push(
                textRef('battleWfrp.log.conditionAvoided', {
                    target: p.basicInfo.name,
                    condition: labelOf(key),
                    skill: test.testSkill,
                })
            );

            return { levels: 0, avoided: true, participant: next, messages };
        }
    }

    return { levels: left, avoided: false, participant: next, messages };
}

/** Resolute: a passed Cool test keeps the Momentum an inflicted condition would cost */
export function resoluteKeepsMomentum(
    p: BattleParticipant,
    edition: EditionProfile,
    rng?: Rng
): { kept: boolean; messages: LogLine[] } {
    if (!rng || !hasTalent(p, 'resolute') || !hasMomentum(p))
        return { kept: false, messages: [] };

    const kept = selfTest(
        p,
        edition,
        rng,
        undefined,
        undefined,
        COOL_REF
    ).passed;

    return {
        kept,
        messages: kept
            ? [
                  textRef('battleWfrp.log.resoluteKept', {
                      target: p.basicInfo.name,
                  }),
              ]
            : [],
    };
}
