import {
    applyDOTEffects,
    applyHOTEffects,
    armEffects,
    countDownAtTurnStart,
} from './effects';
import { runTurnHooks } from './hooks';
import { resetTurnState } from './turn-state';

import { CombatStatus, EffectMarker, isRecharge } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/text-ref';
import {
    findParticipant,
    isActive,
    replaceParticipant,
    sitsOutTurn,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    resolveDowned,
    runAbilities,
} from '@/lib/utils/abilities/engine/core/run-abilities';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { dropBreakOnDamage } from '@/lib/utils/abilities/engine/effects/hp';
import { FORCED_SKIPS_TURN } from '@/lib/utils/abilities/registry/effects/forced';
import { dropHelpFrom } from '@/lib/utils/battle/actions/effects';
import {
    damageTakenEvent,
    emitAndSettle,
    healedEvent,
} from '@/lib/utils/battle/common/emit-events';
import { effectName } from '@/lib/utils/battle/common/terms';
import { restoreMaxHp } from '@/lib/utils/battle/conditions/query';
import { applyDamageConsequences } from '@/lib/utils/battle/damage/consequences';
import { clearGuardedDamage } from '@/lib/utils/battle/damage/regen-guard';
import {
    hazardHit,
    hazardLabel,
    hazardUnder,
} from '@/lib/utils/battle/grid/hazard';
import { landDive } from '@/lib/utils/battle/maneuvers';
import {
    actionsPerTurnPool,
    setExtraActionPool,
} from '@/lib/utils/battle/participant/helpers';
import { offMapOf } from '@/lib/utils/battle/participant/off-map';
import {
    autoUnconscious,
    hasEffectMarker,
} from '@/lib/utils/battle/participant/state';
import { hasAnchors } from '@/lib/utils/battle/spell/anchored-zone';
import { pruneDeadInlineGrants } from '@/lib/utils/battle/spell/inline-grant';
import { resolvePendingHits } from '@/lib/utils/battle/spell/pending-hits';
import { zoneCasterTurnStart } from '@/lib/utils/battle/spell/zone-schedule';
import { zoneTurnStart } from '@/lib/utils/battle/spell/zone-triggers';
import { rollDie } from '@/lib/utils/common/dice';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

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

export interface StartOfTurnHazard {
    message: LogLine;
    damage: number;
    hpBefore: number;
    label: LogLine;
    damageType: string;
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

interface StartOfTurnDamage {
    participant: BattleParticipant;
    others: BattleParticipant[];
    damageMessages: LogLine[];
    healMessages: LogLine[];
    expiredEffects: LogLine[];
    hazard?: StartOfTurnHazard;
    killedByRules: boolean;
    systemDowned: boolean;
    systemSkip: boolean;
    systemPending: boolean;
    events: AbilityEvent[];
    map?: BattleMapConfig;
}

function applyStartOfTurnDamage(
    participant: BattleParticipant,
    allParticipants: BattleParticipant[],
    currentRound: number,
    rng: Rng,
    map: BattleMapConfig | null | undefined,
    rules: Ruleset
): StartOfTurnDamage {
    let updatedParticipant = participant;

    let others = allParticipants;

    const damageMessages: LogLine[] = [];

    const healMessages: LogLine[] = [];

    let expiredEffects: LogLine[] = [];

    let hazardResult: StartOfTurnHazard | undefined;

    let killedByRules = false;

    let zoneMap: BattleMapConfig | undefined;

    let systemDowned = false;

    let systemSkip = false;

    let systemPending = false;

    const events: (AbilityEvent | null)[] = [];

    if (updatedParticipant.battleData.pendingHits?.length) {
        const hits = resolvePendingHits(
            replaceParticipant(allParticipants, updatedParticipant),
            updatedParticipant.basicInfo.id,
            { round: currentRound, rng, rules }
        );

        others = hits.participants;
        updatedParticipant =
            findParticipant(others, updatedParticipant.basicInfo.id) ??
            updatedParticipant;
        damageMessages.push(...hits.messages);
    }

    if (
        updatedParticipant.combatStats.status !== CombatStatus.DEAD &&
        updatedParticipant.combatStats.status !== CombatStatus.UNCONSCIOUS &&
        !sitsOutTurn(updatedParticipant, currentRound)
    ) {
        const dotResult = applyDOTEffects(updatedParticipant, others, rng);

        const beforeDot = updatedParticipant;

        const dotDamage = beforeDot.combatStats.currentHp - dotResult.newHp;

        const hurt = dropBreakOnDamage(
            {
                ...updatedParticipant,
                combatStats: {
                    ...updatedParticipant.combatStats,
                    currentHp: dotResult.newHp,
                },
            },
            dotDamage
        );

        const dotRules =
            dotDamage > 0
                ? applyDamageConsequences({
                      before: beforeDot,
                      after: hurt,
                      amount: dotDamage,
                      rules,
                      rng,
                      participants: others,
                  })
                : null;

        events.push(
            damageTakenEvent({
                actorId:
                    beforeDot.battleData.activeEffects.find((e) => e.dotDamage)
                        ?.source?.participantId ?? null,
                targetId: beforeDot.basicInfo.id,
                amount: dotDamage,
                damageType: beforeDot.battleData.activeEffects.find(
                    (e) => e.dotDamage
                )?.dotDamage?.damageType,
            })
        );
        updatedParticipant = dotRules?.participant ?? hurt;
        others = dotRules?.participants ?? others;
        killedByRules =
            updatedParticipant.combatStats.status === CombatStatus.DEAD;
        damageMessages.push(
            ...dotResult.damageMessages,
            ...(dotRules?.messages ?? [])
        );

        const startHooks = ruleSystemOf(rules).combat.turn?.onTurnStart;

        const ticks =
            startHooks &&
            runTurnHooks(startHooks, {
                participants: replaceParticipant(others, updatedParticipant),
                id: updatedParticipant.basicInfo.id,
                round: currentRound,
                rng,
                rules,
                applyDamage: applyDamageConsequences,
            });

        if (ticks) {
            others = ticks.participants;
            updatedParticipant =
                findParticipant(others, updatedParticipant.basicInfo.id) ??
                updatedParticipant;
            damageMessages.push(...ticks.messages);
            systemDowned = ticks.downed === true;
            systemSkip = ticks.skipTurn === true;
            systemPending = ticks.pending === true;
        }

        const hazard =
            map && updatedParticipant.combatStats.currentHp > 0
                ? hazardUnder(map, updatedParticipant, undefined, {
                      participants: others,
                      rules,
                  })
                : null;

        const hit =
            hazard &&
            hazardHit(
                updatedParticipant,
                hazard,
                currentRound,
                others,
                rng,
                rules
            );

        if (hit) {
            hazardResult = {
                message: hit.message,
                damage: hit.damage,
                hpBefore: updatedParticipant.combatStats.currentHp,
                label: hazardLabel(hazard.label),
                damageType: hazard.damage?.type ?? '',
            };
            events.push(
                damageTakenEvent({
                    actorId: hazard.damage?.casterId ?? null,
                    targetId: updatedParticipant.basicInfo.id,
                    amount: hit.damage,
                    damageType: hazard.damage?.type,
                })
            );
            updatedParticipant = hit.participant;
            others = hit.participants;
            killedByRules =
                updatedParticipant.combatStats.status === CombatStatus.DEAD;
            damageMessages.push(...hit.consequences);
        }

        if (
            map &&
            (map.spellZones || hasAnchors([...others, updatedParticipant])) &&
            updatedParticipant.combatStats.currentHp > 0
        ) {
            const id = updatedParticipant.basicInfo.id;

            const zones = zoneTurnStart(
                map,
                replaceParticipant(others, updatedParticipant),
                id,
                { round: currentRound, rng, rules }
            );

            const sched = zoneCasterTurnStart({
                map: zones.map ?? map,
                participants: zones.participants,
                casterId: id,
                round: currentRound,
                rng,
                rules,
            });

            if (sched.map && sched.map !== map) zoneMap = sched.map;

            others = sched.participants;
            updatedParticipant = findParticipant(others, id) ?? updatedParticipant;
            killedByRules =
                updatedParticipant.combatStats.status === CombatStatus.DEAD;
            damageMessages.push(...zones.messages, ...sched.messages);
        }

        const hotResult = applyHOTEffects(
            updatedParticipant,
            replaceParticipant(others, updatedParticipant)
        );

        events.push(
            healedEvent({
                actorId:
                    updatedParticipant.battleData.activeEffects.find(
                        (e) => e.hotHeal && !e.hotHeal.temp
                    )?.source?.participantId ?? null,
                targetId: updatedParticipant.basicInfo.id,
                amount:
                    hotResult.newHp - updatedParticipant.combatStats.currentHp,
            })
        );

        updatedParticipant = {
            ...updatedParticipant,
            combatStats: {
                ...updatedParticipant.combatStats,
                currentHp: hotResult.newHp,
                tempHp: hotResult.newTempHp,
            },
        };
        healMessages.push(...hotResult.healMessages);

        const { kept, expired } = countDownAtTurnStart(
            updatedParticipant.battleData.activeEffects
        );

        expiredEffects = expired;

        updatedParticipant = restoreMaxHp(
            {
                ...updatedParticipant,
                battleData: {
                    ...updatedParticipant.battleData,
                    activeEffects: armEffects(kept),
                },
            },
            updatedParticipant.battleData.activeEffects.filter(
                (e) => !kept.some((k) => k.id === e.id)
            )
        );
    }

    return {
        participant: updatedParticipant,
        others,
        damageMessages,
        healMessages,
        expiredEffects,
        hazard: hazardResult,
        killedByRules,
        systemDowned,
        systemSkip,
        systemPending,
        events: events.filter((e): e is AbilityEvent => !!e),
        ...(zoneMap && { map: zoneMap }),
    };
}

function resetTurnFlags(
    updated: BattleParticipant,
    original: BattleParticipant,
    allParticipants: BattleParticipant[],
    rng: Rng,
    rules: Ruleset
): {
    participant: BattleParticipant;
    skippedBy: { name: LogLine; percent: number } | undefined;
} {
    const skipChances = original.battleData.activeEffects.flatMap((e) =>
        e.effects
            .filter((d) => d.type === EffectMarker.SKIP_ACTION)
            .map((d) => ({ name: effectName(e), percent: d.value }))
    );

    const skippedBy = isActive(updated)
        ? skipChances.find((s) => rng() * 100 < s.percent)
        : undefined;

    const flagged = {
        ...updated,
        actionFlags: {
            ...updated.actionFlags,
            hasUsedAction: skippedBy !== undefined,
            hasUsedBonusAction: hasEffectMarker(
                original,
                EffectMarker.NO_BONUS_ACTION
            ),
            hasUsedReaction: hasEffectMarker(
                original,
                EffectMarker.NO_REACTION
            ),
        },
        battleData: resetTurnState(updated, { rules }),
    };

    return {
        participant: setExtraActionPool(
            flagged,
            isActive(flagged) ? actionsPerTurnPool(flagged, allParticipants) : 0
        ),
        skippedBy,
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

    const rechargeMessages = recharged.messages;

    const damage = applyStartOfTurnDamage(
        recharged.participant,
        allParticipants,
        currentRound,
        rng,
        map,
        rules
    );

    const {
        others,
        damageMessages,
        healMessages,
        expiredEffects,
        killedByRules,
    } = damage;

    let updatedParticipant = damage.participant;

    let statusChanged = false;

    if (
        updatedParticipant.combatStats.currentHp <= 0 &&
        updatedParticipant.combatStats.status !== CombatStatus.DEAD &&
        (updatedParticipant.combatStats.currentHp < 0 || autoUnconscious(rules))
    ) {
        updatedParticipant = {
            ...updatedParticipant,
            combatStats: {
                ...updatedParticipant.combatStats,
                status:
                    updatedParticipant.combatStats.currentHp < 0
                        ? CombatStatus.DEAD
                        : CombatStatus.UNCONSCIOUS,
            },
        };
        statusChanged = true;
    } else if (killedByRules || damage.systemDowned) {
        statusChanged = true;
    }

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

    if (
        updatedParticipant.battleData.airborne &&
        updatedParticipant.battleData.airborne.since < currentRound
    ) {
        const landed = landDive(participants, id, { map, rng, rules });

        participants = landed.participants;
        abilityMessages.push(...landed.messages);

        for (const d of landed.downed) {
            const r = resolveDowned(participants, d, ctx);

            participants = r.participants;
            abilityMessages.push(...r.messages);
        }
    }

    if (skippedBy)
        abilityMessages.push(
            textRef('battleLog.turn.skipLost', {
                name: participant.basicInfo.name,
                source: skippedBy.name,
            })
        );

    if (!statusChanged && isActive(updatedParticipant)) {
        for (const event of damage.events) {
            const r = emitAndSettle(participants, event, ctx);

            if (!r) continue;

            participants = r.participants;
            abilityMessages.push(...r.messages);
        }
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
        const r = runAbilities(
            participants,
            { type: 'turnStart', actorId: id },
            ctx
        );

        participants = r.participants;
        abilityMessages.push(...r.messages);
    }

    participants = dropHelpFrom(participants, id);

    participants = updateParticipant(participants, id, clearGuardedDamage);

    const finalParticipant =
        findParticipant(participants, id) ??
        clearGuardedDamage(updatedParticipant);

    const unableToUseAnyAttackOrSpell =
        isActive(finalParticipant) &&
        hasEffectMarker(finalParticipant, 'disable_melee_attacks') &&
        hasEffectMarker(finalParticipant, 'disable_ranged_attacks') &&
        hasEffectMarker(finalParticipant, 'disable_spell_casting');

    const forcedSkip =
        isActive(finalParticipant) &&
        FORCED_SKIPS_TURN.has(
            finalParticipant.battleData.forcedAction?.action as never
        );

    const banished =
        isActive(finalParticipant) &&
        offMapOf(finalParticipant)?.mode === 'banish' &&
        !offMapOf(finalParticipant)?.escape;

    return {
        participant: finalParticipant,
        participants,
        damageMessages,
        expiredEffects,
        abilityMessages,
        rechargeMessages,
        statusChanged,
        ...(damage.hazard && { hazard: damage.hazard }),
        ...((damage.systemSkip ||
            unableToUseAnyAttackOrSpell ||
            forcedSkip ||
            banished) && {
            skipTurn: true as const,
        }),
        ...(damage.systemPending && { pending: true as const }),
        ...(damage.map && { map: damage.map }),
    };
}
