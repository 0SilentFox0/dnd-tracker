import { API_ERRORS } from '@/lib/constants/api-errors';
import { CombatStatus } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { resolveDowned } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import {
    scaleStateOf,
    withScale,
} from '@/lib/utils/abilities/engine/core/scales/state';
import { lairOf } from '@/lib/utils/battle/actions/access';
import { settleStatusChange } from '@/lib/utils/battle/damage/consequences';
import { lineText } from '@/lib/utils/battle/log/lines';
import {
    reserveOf,
    returnedToReserve,
} from '@/lib/utils/battle/participant/presence/reserve';
import { isUp, statusForHp } from '@/lib/utils/battle/participant/state';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import {
    BattleAccessError,
    battleActionToEvent,
    BattleRuleError,
    dmEvent,
    systemEvent,
} from '@/lib/utils/battle/store';
import { advanceAfterRemoval } from '@/lib/utils/battle/turn';
import { reanchorTurnIndex } from '@/lib/utils/battle/turn/reanchor-turn-index';
import { planHolds } from '@/lib/utils/battle/turn/victory/victory';
import { rngOf } from '@/lib/utils/common/rng';
import { scaleLabel } from '@/lib/utils/rules/scales/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { PatchParticipantData } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export function patchParticipantMutation(
    ctx: BattleMutationContext,
    participantId: string,
    data: PatchParticipantData
): MutationResult {
    if (data.lairActive !== undefined) {
        if (!ctx.isDM)
            throw new BattleAccessError(403, API_ERRORS.BATTLE_LAIR_DM_ONLY);

        const actor = findParticipant(ctx.participants, participantId);

        if (!actor)
            throw new BattleAccessError(404, API_ERRORS.MEMBER_NOT_FOUND);

        const slot = lairOf(ctx.meta.rules);

        if (!slot.present(actor))
            throw new BattleRuleError(
                'action_rejected',
                API_ERRORS.BATTLE_PARTICIPANT_FEATURE_UNAVAILABLE
            );

        const updated = slot.toggle(actor, data.lairActive);

        return {
            participants: ctx.participants.map((p) =>
                p.basicInfo.id === participantId ? updated : p
            ),
            pending: ctx.pending,
            events: [
                dmEvent(
                    ctx.scene.round,
                    slot.toggleRef(
                        data.lairActive,
                        actor.basicInfo.name
                    )
                ),
            ],
        };
    }

    if (data.removeFromBattle === true)
        return removeParticipant(ctx, participantId);

    if (data.returnToReserve === true)
        return returnToReserve(ctx, participantId);

    if (data.kill === true) return updateHp(ctx, participantId, 0, true);

    if (data.revive === true) return revive(ctx, participantId);

    if (data.currentHp !== undefined)
        return updateHp(ctx, participantId, data.currentHp);

    if (data.scales !== undefined)
        return updateScales(ctx, participantId, data.scales);

    throw new BattleRuleError(
        'action_rejected',
        API_ERRORS.BATTLE_PATCH_PARTICIPANT_EMPTY
    );
}

/** Ids the participant does not carry are ignored */
function updateScales(
    ctx: BattleMutationContext,
    participantId: string,
    values: Record<string, number>
): MutationResult {
    const participant = findParticipant(ctx.participants, participantId);

    if (!participant)
        throw new BattleAccessError(404, API_ERRORS.MEMBER_NOT_FOUND);

    const name = participant.basicInfo.name;

    let updated = participant;

    const events: MutationResult['events'] = [];

    for (const [id, value] of Object.entries(values)) {
        const old = scaleStateOf(updated, id)?.value;

        updated = withScale(updated, id, value);

        const next = scaleStateOf(updated, id)?.value;

        if (old === undefined || next === undefined || next === old) continue;

        const scale = ctx.meta.rules.scales.list.find((s) => s.id === id);

        events.push(
            dmEvent(
                ctx.scene.round,
                textRef('battleLog.dm.scaleChanged', {
                    name,
                    scale: scale ? scaleLabel(scale) : id,
                    old,
                    new: next,
                    veil: scale?.visibleTo ?? 'dm',
                }),
                [{ participantId, participantName: name }]
            )
        );
    }

    return {
        participants: ctx.participants.map((p) =>
            p === participant ? updated : p
        ),
        pending: ctx.pending,
        events,
    };
}

function removeParticipant(
    ctx: BattleMutationContext,
    participantId: string
): MutationResult {
    if (!ctx.participants.some((p) => p.basicInfo.id === participantId))
        return removeFromReserve(ctx, participantId);

    return takeOutOfOrder(ctx, participantId, 'battleLog.dm.removed');
}

function returnToReserve(
    ctx: BattleMutationContext,
    participantId: string
): MutationResult {
    const removed = findParticipant(ctx.participants, participantId);

    if (!removed) throw new BattleAccessError(404, API_ERRORS.MEMBER_NOT_FOUND);

    const out = takeOutOfOrder(
        ctx,
        participantId,
        'battleLog.dm.returnedReserve'
    );

    return {
        ...out,
        pending: [...(out.pending ?? ctx.pending), returnedToReserve(removed)],
    };
}

function takeOutOfOrder(
    ctx: BattleMutationContext,
    participantId: string,
    eventKey: 'battleLog.dm.removed' | 'battleLog.dm.returnedReserve'
): MutationResult {
    const removedIndex = ctx.participants.findIndex(
        (p) => p.basicInfo.id === participantId
    );

    const removed = ctx.participants[removedIndex];

    const participants = ctx.participants.filter(
        (p) => p.basicInfo.id !== participantId
    );

    const removalEvent = dmEvent(
        ctx.scene.round,
        textRef(eventKey, { name: removed.basicInfo.name })
    );

    const kept = reanchorTurnIndex(
        ctx.participants,
        participants,
        ctx.scene.turnIndex
    );

    // the turn was on the deleted one: the next gets a full turn start (from the queue end: a new round)
    if (kept === null) {
        const advanced = advanceAfterRemoval({
            participants,
            pending: ctx.pending,
            scene: ctx.scene,
            map: ctx.meta.map,
            rules: ctx.meta.rules,
            hold: planHolds(ctx.meta.plan),
            before: removedIndex,
        });

        return {
            participants: advanced.participants,
            pending: advanced.pending,
            scene: advanced.scene,
            events: [
                removalEvent,
                ...advanced.actions.map(battleActionToEvent),
            ],
        };
    }

    return {
        participants,
        pending: ctx.pending,
        scene: { turnIndex: kept },
        events: [removalEvent],
    };
}

function removeFromReserve(
    ctx: BattleMutationContext,
    participantId: string
): MutationResult {
    const removed = findParticipant(reserveOf(ctx.pending), participantId);

    if (!removed) throw new BattleAccessError(404, API_ERRORS.MEMBER_NOT_FOUND);

    return {
        participants: ctx.participants,
        pending: ctx.pending.filter((p) => p !== removed),
        events: [
            dmEvent(
                ctx.scene.round,
                textRef('battleLog.dm.removedReserve', {
                    name: removed.basicInfo.name,
                })
            ),
        ],
    };
}

function updateHp(
    ctx: BattleMutationContext,
    participantId: string,
    requestedHp: number,
    kill = false
): MutationResult {
    const idx = ctx.participants.findIndex(
        (p) => p.basicInfo.id === participantId
    );

    if (idx === -1)
        throw new BattleAccessError(404, API_ERRORS.MEMBER_NOT_FOUND);

    const participant = ctx.participants[idx];

    const oldHp = participant.combatStats.currentHp;

    const newHp = Math.min(requestedHp, participant.combatStats.maxHp);

    const updated: BattleParticipant = {
        ...participant,
        combatStats: {
            ...participant.combatStats,
            currentHp: newHp,
            status: statusForHp(participant, newHp, kill, ctx.meta.rules),
        },
    };

    const settled = settleStatusChange(
        participant,
        updated,
        ctx.participants.map((p, i) => (i === idx ? updated : p)),
        ctx.meta.rules
    );

    const order = settled.participants;

    const downed =
        oldHp > 0 && newHp <= 0
            ? resolveDowned(
                  order,
                  { victimId: participantId, actorId: null },
                  {
                      round: ctx.scene.round,
                      rng: rngOf(ctx),
                      rules: ctx.meta.rules,
                  },
                  { allowSurvive: false }
              )
            : { participants: order, messages: [] as LogLine[] };

    const name = updated.basicInfo.name;

    const events: MutationResult['events'] = [
        dmEvent(
            ctx.scene.round,
            kill
                ? textRef('battleLog.dm.killed', { name })
                : textRef('battleLog.dm.hpChanged', {
                      name,
                      old: oldHp,
                      new: newHp,
                  }),
            [{ participantId, participantName: name }],
            [
                {
                    participantId,
                    participantName: name,
                    oldHp,
                    newHp,
                    change: oldHp - newHp,
                },
            ]
        ),
    ];

    const messages = [...settled.messages, ...downed.messages];

    if (messages.length > 0) {
        events.push(systemEvent(ctx.scene.round, lineText(messages, ' | ')));
    }

    return { participants: downed.participants, pending: ctx.pending, events };
}

function revive(
    ctx: BattleMutationContext,
    participantId: string
): MutationResult {
    const idx = ctx.participants.findIndex(
        (p) => p.basicInfo.id === participantId
    );

    if (idx === -1)
        throw new BattleAccessError(404, API_ERRORS.MEMBER_NOT_FOUND);

    const participant = ctx.participants[idx];

    if (isUp(participant))
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_PARTICIPANT_ALREADY_ALIVE
        );

    const oldHp = participant.combatStats.currentHp;

    const newHp = Math.min(1, participant.combatStats.maxHp);

    const woke: BattleParticipant = {
        ...participant,
        combatStats: {
            ...participant.combatStats,
            currentHp: newHp,
            status: CombatStatus.ACTIVE,
        },
    };

    const revived =
        ruleSystemOf(ctx.meta.rules).combat.onRevived?.(woke) ?? woke;

    const participants = settleStatusChange(
        participant,
        revived,
        ctx.participants.map((p, i) => (i === idx ? revived : p)),
        ctx.meta.rules
    ).participants;

    const name = participant.basicInfo.name;

    return {
        participants,
        pending: ctx.pending,
        events: [
            dmEvent(
                ctx.scene.round,
                textRef('battleLog.dm.revived', { name, hp: newHp }),
                [{ participantId, participantName: name }],
                [
                    {
                        participantId,
                        participantName: name,
                        oldHp,
                        newHp,
                        change: oldHp - newHp,
                    },
                ]
            ),
        ],
    };
}
