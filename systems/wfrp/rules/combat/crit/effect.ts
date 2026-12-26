import { notTodayLine, recordCritWound } from './critical';
import { critTakenReaction } from './reaction';
import { resolveRounds } from './rounds-formula';
import type { CritResult } from './table';

import {
    PERMANENT_ROUNDS,
    type Ruleset,
    textRef,
    upsertLabeled,
} from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import { bonus } from '@/systems/wfrp/rules/characteristics/derive';
import {
    sidedMarker,
    spotOf,
} from '@/systems/wfrp/rules/combat/damage/location';
import { participantChars } from '@/systems/wfrp/rules/combat/participant';
import { shrugsOffCritPenalties } from '@/systems/wfrp/rules/combat/talent-flags';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import type { EditionProfile } from '@/systems/wfrp/rules/edition';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine, TextRef } from '@/types/text';

const AMPUTATION_MARKERS: readonly string[] = ['amputated'];

const SPOT_REF = {
    leftArm: textRef('battleWfrp.ui.fortune.locations.leftArm'),
    rightArm: textRef('battleWfrp.ui.fortune.locations.rightArm'),
    leftLeg: textRef('battleWfrp.ui.fortune.locations.leftLeg'),
    rightLeg: textRef('battleWfrp.ui.fortune.locations.rightLeg'),
} as Record<string, TextRef>;

export function applyWfrpCrit(
    target: BattleParticipant,
    crit: CritResult,
    round: number,
    /** Canon5e counts Critical Wounds and can die from them (p172) */
    edition:
        | (Pick<EditionProfile, 'woundModel' | 'conditionModel'> &
              Partial<Pick<EditionProfile, 'traitModel'>>)
        | undefined,
    /** Lets a `wfrpOnCritTaken` ability of the target roll its test */
    react: { rng: Rng; rules: Ruleset } | undefined
): { participant: BattleParticipant; message: LogLine } {
    const counted = edition?.woundModel === 'critical';

    const place = crit.side
        ? SPOT_REF[spotOf(crit.id.split('.')[0], crit.side)]
        : undefined;

    const who = { target: target.basicInfo.name, text: crit.text };

    const base =
        counted && crit.death
            ? place
                ? textRef('battleWfrp.log.critDeathAt', { ...who, place })
                : textRef('battleWfrp.log.critDeath', who)
            : crit.bonusDamage > 0
              ? place
                  ? textRef('battleWfrp.log.critHitAt', {
                        ...who,
                        place,
                        bonus: crit.bonusDamage,
                    })
                  : textRef('battleWfrp.log.critHit', {
                        ...who,
                        bonus: crit.bonusDamage,
                    })
              : place
                ? textRef('battleWfrp.log.critWoundAt', { ...who, place })
                : textRef('battleWfrp.log.critWound', who);

    let participant = target;

    for (const { key, levels } of crit.conditions)
        participant = applyWfrpConditionTo(participant, {
            rng: react?.rng,
            key,
            levels,
            round,
            edition,
            sourceName: crit.text,
        }).participant;

    // Painless ignores the penalties of Critical Wounds, bar amputation (p358)
    const penalties =
        edition?.traitModel === 'canon' && shrugsOffCritPenalties(target)
            ? crit.markers.filter((k) => AMPUTATION_MARKERS.includes(k))
            : crit.markers;

    for (const key of penalties) {
        const rolled = crit.markerRoundsRolled?.[key];

        const timed = rolled
            ? resolveRounds(rolled, bonus(participantChars(target), 't'))
            : crit.markerRounds?.[key];

        const marker = crit.side ? sidedMarker(key, crit.side) : key;

        participant = upsertLabeled(
            participant,
            {
                timedKey: `wfrp:crit:${crit.id}:${marker}`,
                name: `crit.wfrp.${crit.id}.${marker}`,
                label: crit.text,
                type: 'debuff',
                rounds: timed ?? PERMANENT_ROUNDS,
                permanent: timed === undefined,
                stackable: true,
                effects: [{ type: marker, value: 1 }],
            },
            round
        );
    }

    const final = counted
        ? recordCritWound(participant, crit.death)
        : participant;

    const reaction = react
        ? critTakenReaction(final, { ...react, round, edition })
        : undefined;

    const line = notTodayLine(target, final) ?? base;

    return {
        participant: reaction?.participant ?? final,
        message: reaction
            ? textRef('battleWfrp.log.critReacted', {
                  crit: line,
                  note: reaction.note,
              })
            : line,
    };
}
