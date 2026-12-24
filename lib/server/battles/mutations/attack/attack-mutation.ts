import type { Spell } from '@prisma/client';
import type { z } from 'zod';

import {
    getCachedSpells,
    getCachedSummonPool,
} from '@/lib/cache/reference-data';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { attackBodyInputSchema } from '@/lib/schemas/battles';
import { loadReactionSpells } from '@/lib/server/battles/reactions/load-reaction-spells';
import { parseSystemInput } from '@/lib/server/battles/system-input';
import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import {
    findParticipant,
    replaceParticipant,
    withSelf,
} from '@/lib/utils/abilities/engine/core/participants';
import { ammoStatus, spendAmmo } from '@/lib/utils/battle/ammo';
import { spendAttack } from '@/lib/utils/battle/attack/attacks-left';
import {
    canUseInspiration,
    spendInspiration,
} from '@/lib/utils/battle/attack/inspiration';
import {
    assertMainHandAvailable,
    assertMainHandWeapon,
    requestedAttack,
    requestedTargetIds,
} from '@/lib/utils/battle/attack-phase/request';
import { currentAttackFields } from '@/lib/utils/battle/attack-phase/request-fields';
import { runAttackPhase } from '@/lib/utils/battle/attack-phase/run-attack-phase';
import {
    type ActorGuardTexts,
    requireActor,
} from '@/lib/utils/battle/common/control';
import { targetGate } from '@/lib/utils/battle/common/targetable';
import { runWithCritChoice } from '@/lib/utils/battle/crit-choice/run-with-crit-choice';
import type { CritResume } from '@/lib/utils/battle/crit-choice/types';
import { damageDiceSlots } from '@/lib/utils/battle/damage/attack-parts';
import { attackReachError, segmentReachError } from '@/lib/utils/battle/grid';
import { attackSegment } from '@/lib/utils/battle/grid/wall-segments';
import { lineText, withLines } from '@/lib/utils/battle/log/lines';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { sceneStatePatch } from '@/lib/utils/battle/scene-state';
import { toCastableSpell } from '@/lib/utils/battle/spell/to-castable';
import {
    battleActionToEvent,
    BattleRuleError,
    systemEvent,
} from '@/lib/utils/battle/store';
import { ruleErrorOf } from '@/lib/utils/battle/store/errors';
import { REJECT } from '@/lib/utils/battle/store/reject';
import {
    applyAbilitySummons,
    type SummonDeps,
} from '@/lib/utils/battle/summon/ability-summons';
import { advanceTurn, assertCanAct } from '@/lib/utils/battle/turn';
import { planHolds } from '@/lib/utils/battle/turn/victory';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { assertAttackRolls } from '@/lib/utils/battle/validation/dice-checks';
import { withoutUnseenTargets } from '@/lib/utils/battle/validation/unseen-targets';
import { rngOf } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const ATTACKER_TEXTS: ActorGuardTexts = {
    missing: REJECT.attackerMissing,
    forbidden: REJECT.attackForbidden,
    inactive: { code: 'action_rejected', message: REJECT.attackerInactive },
};

export type AttackBody = z.infer<typeof attackBodyInputSchema>;

export function assertAmmo(
    attacker: BattleParticipant,
    attack: BattleAttack
): void {
    const ammo = ammoStatus(attacker, attack);

    if (ammo !== 'ok')
        throw ruleErrorOf(
            'action_rejected',
            ammo === 'empty'
                ? API_ERRORS.OUT_OF_AMMO
                : API_ERRORS.WEAPON_RELOADING
        );
}

function assertAttackInput(
    ctx: BattleMutationContext,
    data: Omit<AttackBody, 'endTurn'>
): void {
    const attacker = findParticipant(ctx.participants, data.attackerId);

    const attack =
        attacker && requestedAttack(attacker, data, ctx.meta.rules);

    // without attacker or attack the attack phase reports the error itself
    if (!attacker || !attack) return;

    assertAmmo(attacker, attack);

    const targetIds = requestedTargetIds(data);

    assertAttackRolls(damageDiceSlots(attacker, attack, ctx.meta.rules), {
        damageRolls: data.damageRolls,
        targetCount: targetIds.length,
    });

    const targets = targetIds.flatMap(
        (id) => findParticipant(ctx.participants, id) ?? []
    );

    const reach = attackReachError(
        ctx.meta.map,
        ctx.participants,
        attacker,
        attack,
        targets,
        ctx.meta.rules
    );

    if (reach) throw ruleErrorOf('action_rejected', reach);
}

export interface AttackMutationDeps extends SummonDeps {
    loadSpells(campaignId: string, ids: string[]): Promise<Spell[]>;
}

const defaultDeps: AttackMutationDeps = {
    loadPool: getCachedSummonPool,
    loadSpells: async (campaignId, ids) =>
        (await getCachedSpells(campaignId)).filter((s) => ids.includes(s.id)),
};

async function loadHitSpells(
    ctx: BattleMutationContext,
    attackerId: string,
    deps: AttackMutationDeps
): Promise<Map<string, CastableSpell>> {
    const attacker = findParticipant(ctx.participants, attackerId);

    if (!attacker) return new Map();

    const ids = [
        ...new Set(
            findFlags(
                withSelf(ctx.participants, attacker),
                attackerId,
                'castSpellOnHit'
            ).flatMap((f) => f.spellIds)
        ),
    ];

    if (ids.length === 0) return new Map();

    const rows = await deps.loadSpells(ctx.scene.campaignId, ids);

    return new Map(rows.map((r) => [r.id, toCastableSpell(r)]));
}

function attackSegmentMutation(
    ctx: BattleMutationContext,
    data: Omit<AttackBody, 'endTurn' | 'targetSegmentId'> & {
        targetSegmentId: string;
    },
    endTurn: boolean,
    serverRolls: boolean | undefined
): MutationResult {
    const serverRoll = !!serverRolls || !!data.serverRoll;

    if (
        data.d20Roll != null &&
        data.d20Roll > ruleSystemOf(ctx.meta.rules).combat.dice
    )
        throw ruleErrorOf('invalid_dice', API_ERRORS.ROLL_OUT_OF_RANGE);

    if (!serverRoll && data.d20Roll == null)
        throw ruleErrorOf('action_rejected', REJECT.rollRequired);

    const attacker = requireActor(
        { ...ctx, scene: { turnIndex: ctx.scene.turnIndex } },
        data.attackerId,
        ATTACKER_TEXTS
    );

    const attack = requestedAttack(attacker, data, ctx.meta.rules);

    assertMainHandAvailable(attacker, attack);

    if (!attack) throw ruleErrorOf('action_rejected', REJECT.noAttackAvailable);

    assertMainHandWeapon(attack);

    const { map } = ctx.meta;

    const segment = map?.wallSegments?.[data.targetSegmentId];

    if (!map || !segment)
        throw ruleErrorOf('action_rejected', API_ERRORS.SEGMENT_NOT_FOUND);

    if (
        ruleSystemOf(ctx.meta.rules).combat.attackBlocked?.(
            attacker,
            attack,
            ctx.meta.rules
        )
    )
        throw ruleErrorOf('action_rejected', API_ERRORS.ATTACK_HAND_DISABLED);

    const reach = segmentReachError(
        map,
        attacker,
        attack,
        segment.cells,
        ctx.meta.rules
    );

    if (reach) throw ruleErrorOf('action_rejected', reach);

    assertAmmo(attacker, attack);
    assertCanAct(ctx, data.attackerId);

    const rng = rngOf(ctx);

    const out = attackSegment({
        map,
        attacker,
        attack,
        segmentId: data.targetSegmentId,
        rng,
        rules: ctx.meta.rules,
        d20: serverRoll ? undefined : data.d20Roll,
    });

    const order = replaceParticipant(
        ctx.participants,
        spendAmmo(
            spendAttack(attacker, ctx.participants, attack, ctx.meta.rules),
            attack
        )
    );

    const events = [systemEvent(ctx.scene.round, lineText(out.log, ' | '))];

    if (!endTurn)
        return {
            participants: order,
            pending: ctx.pending,
            events,
            scene: { map: out.map },
        };

    const advanced = advanceTurn({
        participants: order,
        pending: ctx.pending,
        scene: ctx.scene,
        rng,
        map: out.map,
        rules: ctx.meta.rules,
        hold: planHolds(ctx.meta.plan),
    });

    return {
        participants: advanced.participants,
        pending: advanced.pending,
        scene: { map: out.map, ...advanced.scene },
        events: [...events, ...advanced.actions.map(battleActionToEvent)],
    };
}

function withAmmoSpent(
    order: BattleParticipant[],
    data: Omit<AttackBody, 'endTurn'>,
    rules: BattleMutationContext['meta']['rules']
): BattleParticipant[] {
    const attacker = findParticipant(order, data.attackerId);

    const attack = attacker && requestedAttack(attacker, data, rules);

    return attacker && attack
        ? replaceParticipant(order, spendAmmo(attacker, attack))
        : order;
}

export function createAttackMutation(
    deps: AttackMutationDeps = defaultDeps,
    options: { serverRolls?: boolean } = {}
) {
    return async (
        ctx: BattleMutationContext,
        sent: AttackBody,
        resume?: CritResume,
        replay: { serverRolls?: boolean } = {}
    ): Promise<MutationResult> => {
        const serverRolls = replay.serverRolls ?? options.serverRolls;

        // a resumed attack is stored as it was checked the first time
        const body = resume
            ? currentAttackFields(sent)
            : withoutUnseenTargets(ctx, sent.attackerId, sent);

        const { endTurn, ...rest } = body;

        if (rest.targetSegmentId)
            return attackSegmentMutation(
                ctx,
                { ...rest, targetSegmentId: rest.targetSegmentId },
                endTurn,
                serverRolls
            );

        const data = {
            ...rest,
            system: await parseSystemInput(
                ctx.meta.rules,
                'attackInput',
                rest,
                !!serverRolls || !!rest.serverRoll
            ),
        };

        requireActor(ctx, data.attackerId, ATTACKER_TEXTS);
        assertAttackInput(ctx, data);
        assertCanAct(ctx, data.attackerId);

        const blocked = resume
            ? undefined
            : targetGate({
                  participants: ctx.participants,
                  actorId: data.attackerId,
                  targetIds: requestedTargetIds(data),
                  rules: ctx.meta.rules,
                  map: ctx.meta.map,
                  rng: rngOf(ctx),
              });

        if (blocked)
            return {
                participants: blocked.participants,
                pending: ctx.pending,
                events: [
                    systemEvent(ctx.scene.round, lineText(blocked.log, ' | ')),
                ],
            };

        let participants = ctx.participants;

        if (data.rerollToken) {
            if (
                !canUseInspiration(
                    findParticipant(participants, data.attackerId),
                    ctx.meta.rules
                )
            )
                throw new BattleRuleError(
                    'action_rejected',
                    API_ERRORS.NO_INSPIRATION
                );

            participants = spendInspiration(
                participants,
                data.attackerId,
                ctx.meta.rules
            );
        }

        const hitSpells = await loadHitSpells(ctx, data.attackerId, deps);

        const spells = await loadReactionSpells(
            participants,
            ctx.meta.rules,
            (ids) => deps.loadSpells(ctx.scene.campaignId, ids)
        );

        return runWithCritChoice(ctx, {
            action: 'attack',
            actorId: data.attackerId,
            request: body,
            enabled: ctx.meta.critChoiceByDm,
            serverRolls,
            resume,
            reactions: { spells },
            run: async ({ rng, crit }) => {
                const phase = runAttackPhase({
                    battle: {
                        initiativeOrder: participants,
                        currentRound: ctx.scene.round,
                        currentTurnIndex: ctx.scene.turnIndex,
                    },
                    data,
                    battleId: ctx.scene.id,
                    userId: ctx.userId,
                    isDM: ctx.isDM,
                    rng,
                    crit,
                    serverRolls,
                    map: ctx.meta.map,
                    rules: ctx.meta.rules,
                    hitSpells,
                    sceneState: ctx.scene.sceneState,
                });

                const summoned = await applyAbilitySummons(
                    phase.summons,
                    phase.finalInitiativeOrder,
                    {
                        campaignId: ctx.scene.campaignId,
                        battleId: ctx.scene.id,
                        rng,
                        rules: ctx.meta.rules,
                        deps,
                    }
                );

                const order = withAmmoSpent(
                    summoned.order,
                    data,
                    ctx.meta.rules
                );

                const actions = phase.allBattleActions.map((a, i, all) =>
                    i === all.length - 1 ? withLines(a, summoned.messages) : a
                );

                const events = actions.map(battleActionToEvent);

                const patch = sceneStatePatch(
                    ctx.scene.sceneState,
                    phase.sceneState
                );

                if (!endTurn)
                    return {
                        participants: order,
                        pending: ctx.pending,
                        events,
                        ...(Object.keys(patch).length > 0 && { scene: patch }),
                    };

                const advanced = advanceTurn({
                    participants: order,
                    pending: ctx.pending,
                    scene: ctx.scene,
                    rng,
                    map: ctx.meta.map,
                    rules: ctx.meta.rules,
                    hold: planHolds(ctx.meta.plan),
                });

                return {
                    participants: advanced.participants,
                    pending: advanced.pending,
                    scene: { ...patch, ...advanced.scene },
                    events: [
                        ...events,
                        ...advanced.actions.map(battleActionToEvent),
                    ],
                };
            },
        });
    };
}

export const attackMutation = createAttackMutation();
