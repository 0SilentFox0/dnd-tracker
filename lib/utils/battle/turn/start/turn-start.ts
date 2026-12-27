import { losesTurn, runTurnStartAbilities } from './mechanic-turn';
import { resetTurnFlags } from './turn-flags';
import {
    applyStartOfTurnDamage,
    type StartOfTurnHazard,
} from './turn-start-damage';

import { CombatStatus, isRecharge } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    isActive,
    replaceParticipant,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { resolveDowned } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { dropHelpFrom } from '@/lib/utils/battle/actions/effects';
import { emitAndSettle } from '@/lib/utils/battle/common/emit-events';
import { clearGuardedDamage } from '@/lib/utils/battle/damage/regen-guard';
import { landDive } from '@/lib/utils/battle/maneuvers';
import { autoUnconscious } from '@/lib/utils/battle/participant/state';
import { regenMagic } from '@/lib/utils/battle/spell/pay/build';
import { MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import { manaLeft } from '@/lib/utils/battle/spell/pay/mana';
import { pruneDeadInlineGrants } from '@/lib/utils/battle/spell/source/inline-grant';
import { rollDie } from '@/lib/utils/common/dice';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export type { StartOfTurnHazard } from './turn-start-damage';

export interface StartOfTurnResult {
    participant: BattleParticipant;
    participants: BattleParticipant[];
    damageMessages: LogLine[];
    expiredEffects: LogLine[];
    abilityMessages: LogLine[];
    rechargeMessages: LogLine[];
    statusChanged: boolean;
    /** an onTurnStart hook skips this turn / holds it for a decision */
    skipTurn?: true;
    pending?: true;
    hazard?: StartOfTurnHazard;
    map?: BattleMapConfig;
}

function rechargePools(
    participant: BattleParticipant,
    rng: Rng
): { participant: BattleParticipant; messages: LogLine[] } {
    let updated = participant;

    const messages: LogLine[] = [];

    for (const [key, pool] of Object.entries(
        participant.battleData.pools ?? {}
    )) {
        const usage = participant.battleData.abilityUsage?.[key];

        const threshold = pool.recharge;

        if (!usage || usage.battle <= 0 || !isRecharge(threshold)) continue;

        const roll = rollDie(6, rng);

        const recharged = roll >= threshold;

        if (recharged) {
            updated = {
                ...updated,
                battleData: {
                    ...updated.battleData,
                    abilityUsage: {
                        ...updated.battleData.abilityUsage,
                        [key]: { ...usage, battle: 0 },
                    },
                },
            };
        }

        messages.push(
            textRef(
                recharged
                    ? 'battleLog.turn.recharged'
                    : 'battleLog.turn.notRecharged',
                { pool: pool.label, roll }
            )
        );
    }

    return { participant: updated, messages };
}

function regenerateMana(
    participant: BattleParticipant,
    round: number
): { participant: BattleParticipant; messages: LogLine[] } {
    const updated = regenMagic(participant, round);

    const pool = updated.battleData.pools?.[MANA_KEY];

    const current = manaLeft(updated)?.current ?? 0;

    const amount = current - (manaLeft(participant)?.current ?? 0);

    return {
        participant: updated,
        messages:
            pool && amount > 0
                ? [
                      textRef('battleLog.magic.regen', {
                          name: participant.basicInfo.name,
                          amount,
                          pool: pool.label || textRef('abilityText.derived.castUnit.mana'),
                          current,
                          max: pool.max,
                      }),
                  ]
                : [],
    };
}

/** A diver who took off in an earlier round comes down at the start of its turn */
function landAirborne(
    order: BattleParticipant[],
    id: string,
    ctx: {
        round: number;
        rng: Rng;
        map: BattleMapConfig | null | undefined;
        rules: Ruleset;
    }
) {
    const airborne = findParticipant(order, id)?.battleData.airborne;

    const messages: LogLine[] = [];

    if (!airborne || airborne.since >= ctx.round)
        return { participants: order, messages };

    const landed = landDive(order, id, ctx);

    let participants = landed.participants;

    messages.push(...landed.messages);

    for (const event of landed.events) {
        const r = emitAndSettle(participants, event, ctx);

        if (!r) continue;

        participants = r.participants;
        messages.push(...r.messages);
    }

    for (const d of landed.downed) {
        const r = resolveDowned(participants, d, ctx);

        participants = r.participants;
        messages.push(...r.messages);
    }

    return { participants, messages };
}

/** A bearer at no health falls unconscious, below it dies */
function dropIfOutOfHealth(
    participant: BattleParticipant,
    rules: Ruleset
): { participant: BattleParticipant; changed: boolean } {
    const { currentHp, status } = participant.combatStats;

    if (
        currentHp > 0 ||
        status === CombatStatus.DEAD ||
        (currentHp === 0 && !autoUnconscious(rules))
    )
        return { participant, changed: false };

    return {
        participant: {
            ...participant,
            combatStats: {
                ...participant.combatStats,
                status:
                    currentHp < 0
                        ? CombatStatus.DEAD
                        : CombatStatus.UNCONSCIOUS,
            },
        },
        changed: true,
    };
}

/** `map`: a hazard cell under the participant damages after DoT. */
export function processStartOfTurn(
    participant: BattleParticipant,
    currentRound: number,
    allParticipants: BattleParticipant[],
    rng: Rng = Math.random,
    map: BattleMapConfig | null | undefined,
    rules: Ruleset
): StartOfTurnResult {
    const recharged = rechargePools({ ...participant }, rng);

    const regenerated = regenerateMana(
        recharged.participant,
        currentRound
    );

    const rechargeMessages = [
        ...recharged.messages,
        ...regenerated.messages,
    ];

    const damage = applyStartOfTurnDamage(
        regenerated.participant,
        allParticipants,
        { round: currentRound, rng, map, rules }
    );

    const {
        others,
        damageMessages,
        healMessages,
        expiredEffects,
        killedByRules,
    } = damage;

    const fallen = dropIfOutOfHealth(damage.participant, rules);

    let updatedParticipant = fallen.participant;

    const statusChanged =
        fallen.changed || killedByRules || !!damage.systemDowned;

    const reset = resetTurnFlags(
        updatedParticipant,
        participant,
        allParticipants,
        rng,
        rules
    );

    const { skippedBy } = reset;

    updatedParticipant = pruneDeadInlineGrants(
        reset.participant,
        currentRound,
        allParticipants,
        rules
    );

    const id = participant.basicInfo.id;

    const ctx = { round: currentRound, rng, map, rules };

    let participants = allParticipants.some((p) => p.basicInfo.id === id)
        ? replaceParticipant(others, updatedParticipant)
        : [updatedParticipant];

    const abilityMessages: LogLine[] = [...healMessages];

    const landing = landAirborne(participants, id, ctx);

    participants = landing.participants;
    abilityMessages.push(...landing.messages);

    if (skippedBy)
        abilityMessages.push(
            textRef('battleLog.turn.skipLost', {
                name: participant.basicInfo.name,
                source: skippedBy.name,
            })
        );

    // Also for a bearer the blow dropped: its guardian and the dealer still answer
    for (const event of damage.events) {
        const r = emitAndSettle(participants, event, ctx);

        if (!r) continue;

        participants = r.participants;
        abilityMessages.push(...r.messages);
    }

    if (statusChanged) {
        const r = resolveDowned(
            participants,
            { victimId: id, actorId: null },
            ctx
        );

        participants = r.participants;
        abilityMessages.push(...r.messages);
    } else if (isActive(updatedParticipant)) {
        const r = runTurnStartAbilities(participants, id, ctx);

        participants = r.participants;
        abilityMessages.push(...r.messages);
    }

    participants = dropHelpFrom(participants, id);

    participants = updateParticipant(participants, id, clearGuardedDamage);

    const finalParticipant =
        findParticipant(participants, id) ??
        clearGuardedDamage(updatedParticipant);

    return {
        participant: finalParticipant,
        participants,
        damageMessages,
        expiredEffects,
        abilityMessages,
        rechargeMessages,
        statusChanged,
        ...(damage.hazard && { hazard: damage.hazard }),
        ...((damage.systemSkip || losesTurn(finalParticipant)) && {
            skipTurn: true as const,
        }),
        ...(damage.systemPending && { pending: true as const }),
        ...(damage.map && { map: damage.map }),
    };
}
