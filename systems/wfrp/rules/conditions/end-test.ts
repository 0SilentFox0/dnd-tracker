import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
} from '../characteristics/constants';
import { skillTarget, value } from '../characteristics/derive';
import { participantChars } from '../combat/participant';
import { editionOf } from '../edition';
import { resolvePercentileTest } from '../percentile';
import { resolveModeSources } from '../percentile/advantage';
import {
    powerFits,
    powerForced,
    type SessionPowerOffer,
    sessionPowerOffers,
    softenerOf,
    usablePower,
} from '../percentile/session-power';
import {
    difficultyStepSl,
    wfrpTestBonus,
    type WfrpTestRef,
} from '../percentile/test-bonus';
import { WFRP_TEST_GROUPS } from '../percentile/test-groups';
import { wfrpState } from '../state';
import { applyWfrpConditionTo } from './apply';
import {
    isWfrpConditionKey,
    WFRP_CONDITION_REGISTRY,
    type WfrpConditionKey,
} from './catalog';
import { conditionRuleOf } from './condition-rules';
import { conditionLevel } from './levels';
import { reduceWfrpCondition } from './reduce';
import { selfSlMod, selfTestMod } from './test-mod';

import { dynamicTextRef, type Ruleset, textRef } from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

type EndTest = { skill: string } | { characteristic: CharacteristicKey };

const END_GROUPS: Partial<Record<string, readonly string[]>> = {
    poisoned: [WFRP_TEST_GROUPS.resistPoison],
};

const conditionLabel = (key: WfrpConditionKey) =>
    dynamicTextRef(`battleWfrp.conditions.${key}.label`);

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

/** The spell that laid the condition may name its own test */
function endTestFor(p: BattleParticipant, key: WfrpConditionKey) {
    const own = conditionRuleOf(p, key)?.endTest;

    return own ? endTestOf(own) : WFRP_CONDITION_REGISTRY[key].endTest;
}

/** Unspent once-per-session powers that fit the end test of `key` */
export function conditionEndPowers(
    p: BattleParticipant,
    key: string
): SessionPowerOffer[] {
    if (!isWfrpConditionKey(key)) return [];

    const endTest = endTestFor(p, key);

    if (!endTest || endTest === 'stand') return [];

    const ref = endRefOf(p, key, endTest);

    const used = wfrpState(p).sessionUsed ?? [];

    return sessionPowerOffers(p).filter(
        (o) => powerFits(o, ref) && !used.includes(o.key)
    );
}

interface EndAttempt {
    round: number;
    rng: Rng;
    rules: Ruleset;
    presetRoll?: number;
    /** Ability key of a once-per-session power to spend on the test */
    power?: string;
}

function rollEndTest(
    ps: BattleParticipant[],
    p: BattleParticipant,
    key: WfrpConditionKey,
    endTest: EndTest,
    ctx: EndAttempt
) {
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

    const soft = softenerOf(power);

    const target = base + soft(selfTestMod(p, 'test', edition));

    const bonus = wfrpTestBonus(ps, p.basicInfo.id, ref, { rules: ctx.rules });

    const modeOf = resolveModeSources(
        power?.power === 'ignoreNegatives'
            ? { ...bonus.modes, disadvantage: 0 }
            : bonus.modes
    );

    const forced = powerForced(power);

    const test = resolvePercentileTest({
        target,
        slModifier:
            soft(selfSlMod(p, edition)) +
            soft(bonus.sl) +
            soft(modeOf.slMod) +
            soft(difficultyStepSl('average', bonus.difficultyStep)),
        slModel: edition.slModel,
        mode: modeOf.mode,
        unitsSl: bonus.unitsSl,
        rng: ctx.rng,
        presetRoll: ctx.presetRoll,
        ...(forced && { forced }),
    });

    return { test, target, power };
}

/** Entangled is an opposed test against the Strength that holds the target */
function settleEndTest(
    p: BattleParticipant,
    key: WfrpConditionKey,
    { test, target }: Pick<ReturnType<typeof rollEndTest>, 'test' | 'target'>,
    ctx: EndAttempt
): { net: number; success: boolean } {
    const hold =
        key === 'entangled' ? wfrpState(p).entangledStrength : undefined;

    if (hold === undefined)
        return {
            net: test.sl,
            success: test.outcome === 'success' || test.outcome === 'critical',
        };

    const held = resolvePercentileTest({
        target: hold,
        slModel: editionOf(ctx.rules).slModel,
        rng: ctx.rng,
    });

    const net = test.sl - held.sl;

    return { net, success: net > 0 || (net === 0 && target > hold) };
}

/** Levels off by SL; shaking off Poisoned or Stunned leaves the target Fatigued in the canon edition */
function cureCondition(
    p: BattleParticipant,
    key: WfrpConditionKey,
    net: number,
    ctx: EndAttempt
): BattleParticipant {
    const rule = conditionRuleOf(p, key);

    const edition = editionOf(ctx.rules);

    const canon = edition.conditionModel === 'sl';

    const levels = canon && key !== 'bleeding' ? 1 + Math.max(0, net - 1) : 1;

    const cured = reduceWfrpCondition(p, key, rule?.lock ? 'all' : levels);

    const tires =
        cured.removed &&
        canon &&
        !rule?.endTest &&
        (key === 'poisoned' ||
            (key === 'stunned' && conditionLevel(p, 'fatigued') === 0));

    if (!tires) return cured.participant;

    return applyWfrpConditionTo(cured.participant, {
        rng: ctx.rng,
        key: 'fatigued',
        round: ctx.round,
        sourceName: conditionLabel(key),
        edition,
    }).participant;
}

export function attemptWfrpConditionEnd(
    ps: BattleParticipant[],
    id: string,
    key: string,
    ctx: EndAttempt
): SystemConditionResult & { success: boolean; powerSpent?: string } {
    const none = { participants: ps, messages: [], success: false };

    const p = ps.find((x) => x.basicInfo.id === id);

    if (!p || !isWfrpConditionKey(key) || conditionLevel(p, key) === 0)
        return none;

    const rule = conditionRuleOf(p, key);

    if (rule?.lock && !rule.endTest) return none;

    const endTest = endTestFor(p, key);

    if (endTest === null) return none;

    const replace = (next: BattleParticipant) =>
        ps.map((x) => (x === p ? next : x));

    const { name } = p.basicInfo;

    if (endTest === 'stand')
        return {
            participants: replace(
                reduceWfrpCondition(p, key, 'all').participant
            ),
            messages: [textRef('battleWfrp.log.stand', { name })],
            success: true,
        };

    const rolled = rollEndTest(ps, p, key, endTest, ctx);

    const { net, success } = settleEndTest(p, key, rolled, ctx);

    return {
        participants: success ? replace(cureCondition(p, key, net, ctx)) : ps,
        messages: [
            textRef(
                success
                    ? 'battleWfrp.log.endTestSuccess'
                    : 'battleWfrp.log.endTestFail',
                {
                    name,
                    condition: conditionLabel(key),
                    roll: rolled.test.roll,
                    target: rolled.target,
                    sl: net,
                }
            ),
        ],
        success,
        ...(rolled.power && { powerSpent: rolled.power.key }),
    };
}
