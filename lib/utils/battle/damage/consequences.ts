import { textRef } from '@/lib/i18n/text-ref';
import { hpPool } from '@/lib/utils/abilities/engine/core/event-builders';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import type { SummonRequest } from '@/lib/utils/abilities/engine/core/types';
import { applyDamageToTarget } from '@/lib/utils/battle/attack/process/damage';
import { splitGuardedDamage } from '@/lib/utils/battle/attack/process/guard';
import type { RiderPicker } from '@/lib/utils/battle/crit-choice/types';
import { resolveGuardianDowned } from '@/lib/utils/battle/damage/downed-resolver';
import { markGuardedDamage } from '@/lib/utils/battle/damage/regen-guard';
import { revertOnZero } from '@/lib/utils/battle/transform/revert';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

export interface DamageConsequencesInput {
    before: BattleParticipant;
    after: BattleParticipant;
    amount: number;
    damageType?: string;
    /** Undefined: damage that was no attack roll */
    crit: boolean | undefined;
    rules: Ruleset;
    rng: () => number;
    participants: BattleParticipant[];
    location?: string;
    round: number;
    rider?: RiderPicker;
    map: BattleMapConfig | null | undefined;
    /** The guardian's share is already taken off `amount`, or this blow is that share */
    guardSettled?: boolean;
    /** Who is credited with the damage and with a kill by it */
    actorId?: string | null;
}

export interface DamageConsequencesResult {
    participant: BattleParticipant;
    participants: BattleParticipant[];
    messages: LogLine[];
    /** What the target itself took of the blow, when a guardian took the rest */
    taken?: number;
    /** `killed`: the share dropped it and nothing held it up, so it is already settled */
    guard?: { id: string; lost: number; killed: boolean };
    summons?: SummonRequest[];
}

/** A guardian takes its share of whatever hurts the one it guards, and nobody guards that share */
export function applyDamageConsequences(
    input: DamageConsequencesInput
): DamageConsequencesResult {
    if (input.guardSettled) return consequencesOf(input);

    const { targetDamage, guardianId, guardianDamage } = splitGuardedDamage(
        input.participants,
        input.before.basicInfo.id,
        input.amount
    );

    if (!guardianId) return consequencesOf(input);

    const after = givenBack(input.before, input.after, targetDamage);

    const own = consequencesOf({
        ...input,
        after,
        amount: targetDamage,
        participants: replaceParticipant(input.participants, after),
        guardSettled: true,
    });

    const guardian = findParticipant(own.participants, guardianId)!;

    const hurt = applyDamageToTarget(guardian, guardianDamage, input.rules);

    const shared = consequencesOf({
        ...input,
        before: guardian,
        after: hurt,
        amount: guardianDamage,
        participants: replaceParticipant(own.participants, hurt),
        crit: undefined,
        location: undefined,
        rider: undefined,
        guardSettled: true,
    });

    // nobody else knows the guardian was hurt, so it is saved or killed here
    const settled = resolveGuardianDowned(
        shared.participants,
        { victimId: guardianId, actorId: input.actorId ?? null },
        {
            round: input.round,
            rng: input.rng,
            rules: input.rules,
            map: input.map,
        }
    );

    return {
        participant: own.participant,
        participants: settled.participants,
        summons: settled.summons,
        taken: targetDamage,
        guard: {
            id: guardianId,
            lost: hpPool(guardian) - hpPool(hurt),
            killed: !settled.survived,
        },
        messages: [
            ...own.messages,
            textRef('battleLog.attack.guard', {
                guardian: guardian.basicInfo.name,
                damage: guardianDamage,
                target: input.before.basicInfo.name,
            }),
            ...shared.messages,
            ...settled.messages,
        ],
    };
}

/** `after` with only `kept` of the blow left in it: temporary HP went first */
function givenBack(
    before: BattleParticipant,
    after: BattleParticipant,
    kept: number
): BattleParticipant {
    const was = before.combatStats;

    const now = after.combatStats;

    const fromTemp = Math.min(was.tempHp - now.tempHp, kept);

    const lost = was.currentHp - now.currentHp;

    const fromHp = Math.min(lost, kept - fromTemp);

    return {
        ...after,
        combatStats: {
            ...now,
            tempHp: was.tempHp - fromTemp,
            currentHp: was.currentHp - fromHp,
            status: fromHp < lost ? was.status : now.status,
        },
    };
}

function consequencesOf(
    input: DamageConsequencesInput
): DamageConsequencesResult {
    const reverted = revertOnZero(input.before, input.after, input.amount);

    if (reverted) {
        const note = textRef('battleLog.transform.formLost', {
            name: input.after.basicInfo.name,
            hasOverflow: String(reverted.overflow > 0),
            overflow: reverted.overflow,
        });

        const inner = consequencesOf({
            ...input,
            before: reverted.before,
            after: reverted.after,
            amount: reverted.overflow,
            participants: replaceParticipant(
                input.participants,
                reverted.after
            ),
        });

        return { ...inner, messages: [note, ...inner.messages] };
    }

    const { combat } = ruleSystemOf(input.rules);

    const result = (combat.onDamaged ?? []).reduce(
        (acc, hook) => hook(input, acc),
        combat.onZeroHp(input)
    );

    if (!input.damageType) return result;

    if (input.amount <= 0) return result;

    const marked = markGuardedDamage(result.participant, input.damageType);

    return marked === result.participant
        ? result
        : withParticipant(result, marked);
}

function withParticipant(
    result: DamageConsequencesResult,
    participant: BattleParticipant
): DamageConsequencesResult {
    return {
        ...result,
        participant,
        participants: replaceParticipant(result.participants, participant),
    };
}

export function settleStatusChange(
    before: BattleParticipant,
    after: BattleParticipant,
    participants: BattleParticipant[],
    rules: Ruleset
): DamageConsequencesResult {
    return ruleSystemOf(rules).combat.onZeroHp({
        before,
        after,
        amount: 0,
        rules,
        rng: () => 0,
        participants,
        manual: true,
        crit: undefined,
        round: 0,
        map: undefined,
    });
}
