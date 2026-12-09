import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
} from '../characteristics/constants';
import { skillTarget, value } from '../characteristics/derive';
import { participantChars } from '../combat/participant';
import { editionOf } from '../edition';
import { conditionRuleOf } from '../magic/condition-rules';
import { resolvePercentileTest } from '../percentile';
import { resolveModeSources } from '../percentile/advantage';
import {
    keepPositive,
    powerFits,
    type SessionPowerOffer,
    sessionPowerOffers,
    usablePower,
} from '../percentile/session-power';
import {
    difficultyStepSl,
    wfrpTestBonus,
    type WfrpTestRef,
} from '../percentile/test-bonus';
import { WFRP_TEST_GROUPS } from '../percentile/test-groups';
import { wfrpState } from '../state';
import { applyWfrpConditionTo, reduceWfrpCondition } from './apply';
import { isWfrpConditionKey, WFRP_CONDITION_REGISTRY } from './catalog';
import { conditionLevel } from './levels';
import { selfSlMod, selfTestMod } from './test-mod';

import { dynamicTextRef, type Ruleset, textRef } from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

type EndTest = { skill: string } | { characteristic: CharacteristicKey };

const END_GROUPS: Partial<Record<string, readonly string[]>> = {
    poisoned: [WFRP_TEST_GROUPS.resistPoison],
};

const endTestOf = (test: string): EndTest =>
    (CHARACTERISTIC_KEYS as readonly string[]).includes(test)
        ? { characteristic: test as CharacteristicKey }
        : { skill: test };

function endRefOf(
    p: BattleParticipant,
    key: string,
    endTest: EndTest
): WfrpTestRef {
    return {
        ...('skill' in endTest
            ? {
                  skill: endTest.skill,
                  characteristic:
                      skillTarget(participantChars(p), endTest.skill)
                          ?.characteristic ?? 't',
              }
            : { characteristic: endTest.characteristic }),
        groups: END_GROUPS[key] ?? [],
    };
}

/** Unspent once-per-session powers that fit the end test of `key` */
export function conditionEndPowers(
    p: BattleParticipant,
    key: string
): SessionPowerOffer[] {
    if (!isWfrpConditionKey(key)) return [];

    const rule = conditionRuleOf(p, key);

    const endTest = rule?.endTest
        ? endTestOf(rule.endTest)
        : WFRP_CONDITION_REGISTRY[key].endTest;

    if (!endTest || endTest === 'stand') return [];

    const ref = endRefOf(p, key, endTest);

    const used = wfrpState(p).sessionUsed ?? [];

    return sessionPowerOffers(p).filter(
        (o) => powerFits(o, ref) && !used.includes(o.key)
    );
}

export function attemptWfrpConditionEnd(
    ps: BattleParticipant[],
    id: string,
    key: string,
    ctx: {
        round: number;
        rng: Rng;
        rules: Ruleset;
        presetRoll?: number;
        /** Ability key of a once-per-session power to spend on the test */
        power?: string;
    }
): SystemConditionResult & { success: boolean; powerSpent?: string } {
    const none = { participants: ps, messages: [], success: false };

    const p = ps.find((x) => x.basicInfo.id === id);

    if (!p || !isWfrpConditionKey(key) || conditionLevel(p, key) === 0)
        return none;

    const rule = conditionRuleOf(p, key);

    if (rule?.lock && !rule.endTest) return none;

    const endTest = rule?.endTest
        ? endTestOf(rule.endTest)
        : WFRP_CONDITION_REGISTRY[key].endTest;

    if (endTest === null) return none;

    const condition = dynamicTextRef(`battleWfrp.conditions.${key}.label`);

    const replace = (next: BattleParticipant) =>
        ps.map((x) => (x === p ? next : x));

    if (endTest === 'stand') {
        const { participant } = reduceWfrpCondition(p, key, 'all');

        return {
            participants: replace(participant),
            messages: [
                textRef('battleWfrp.log.stand', { name: p.basicInfo.name }),
            ],
            success: true,
        };
    }

    const c = participantChars(p);

    const base =
        'skill' in endTest
            ? (skillTarget(c, endTest.skill)?.target ?? 0)
            : value(c, endTest.characteristic);

    const edition = editionOf(ctx.rules);

    const ref = endRefOf(p, key, endTest);

    const power = usablePower(
        sessionPowerOffers(p),
        ctx.power,
        ref,
        wfrpState(p).sessionUsed ?? []
    );

    const soft = (n: number) => (power?.power === 'ignoreNegatives' ? keepPositive(n) : n);

    const target = base + soft(selfTestMod(p, 'test', edition));

    const bonus = wfrpTestBonus(ps, id, ref, { rules: ctx.rules });

    const modeOf = resolveModeSources(
        power?.power === 'ignoreNegatives'
            ? { ...bonus.modes, disadvantage: 0 }
            : bonus.modes
    );

    const t = resolvePercentileTest({
        target,
        slModifier:
            soft(selfSlMod(p, edition)) +
            soft(bonus.sl) +
            soft(modeOf.slMod) +
            soft(difficultyStepSl('average', bonus.difficultyStep)),
        slModel: edition.slModel,
        mode: modeOf.mode,
        rng: ctx.rng,
        presetRoll: ctx.presetRoll,
        ...(power?.power === 'autoPass' && {
            forced: { outcome: 'success' as const, minSl: 0 },
        }),
    });

    const hold =
        key === 'entangled' ? wfrpState(p).entangledStrength : undefined;

    let net = t.sl;

    let success = t.outcome === 'success' || t.outcome === 'critical';

    if (hold !== undefined) {
        const held = resolvePercentileTest({
            target: hold,
            slModel: edition.slModel,
            rng: ctx.rng,
        });

        net = t.sl - held.sl;

        success = net > 0 || (net === 0 && target > hold);
    }

    const params = {
        name: p.basicInfo.name,
        condition,
        roll: t.roll,
        target,
        sl: net,
    };

    const canon = edition.conditionModel === 'sl';

    const cured = success
        ? reduceWfrpCondition(
              p,
              key,
              rule?.lock
                  ? 'all'
                  : canon && key !== 'bleeding'
                    ? 1 + Math.max(0, net - 1)
                    : 1
          )
        : null;

    const fatigue =
        cured?.removed &&
        canon &&
        !rule?.endTest &&
        (key === 'poisoned' ||
            (key === 'stunned' && conditionLevel(p, 'fatigued') === 0))
            ? applyWfrpConditionTo(cured.participant, {
                  rng: ctx.rng,
                  key: 'fatigued',
                  round: ctx.round,
                  sourceName: condition,
                  edition,
              })
            : null;

    const participants = cured ? replace((fatigue ?? cured).participant) : ps;

    return {
        participants,
        messages: [
            textRef(
                success
                    ? 'battleWfrp.log.endTestSuccess'
                    : 'battleWfrp.log.endTestFail',
                params
            ),
        ],
        success,
        ...(power && { powerSpent: power.key }),
    };
}
