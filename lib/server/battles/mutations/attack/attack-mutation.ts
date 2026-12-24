import type { Spell } from '@prisma/client';

import {
    assertAttackInput,
    type AttackBody,
    ATTACKER_TEXTS,
} from './attack-input';
import { attackSegmentMutation } from './segment-attack';

import {
    getCachedSpells,
    getCachedSummonPool,
} from '@/lib/cache/reference-data';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { loadReactionSpells } from '@/lib/server/battles/reactions/load-reaction-spells';
import { parseSystemInput } from '@/lib/server/battles/system-input';
import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import {
    findParticipant,
    replaceParticipant,
    withSelf,
} from '@/lib/utils/abilities/engine/core/participants';
import { spendAmmo } from '@/lib/utils/battle/ammo';
import {
    canUseInspiration,
    spendInspiration,
} from '@/lib/utils/battle/attack/inspiration';
import {
    requestedAttack,
    requestedTargetIds,
} from '@/lib/utils/battle/attack-phase/request';
import { currentAttackFields } from '@/lib/utils/battle/attack-phase/request-fields';
import { runAttackPhase } from '@/lib/utils/battle/attack-phase/run-attack-phase';
import { requireActor } from '@/lib/utils/battle/common/control';
import { targetGate } from '@/lib/utils/battle/common/targetable';
import { runWithCritChoice } from '@/lib/utils/battle/crit-choice/run-with-crit-choice';
import type {
    CritPicker,
    CritResume,
} from '@/lib/utils/battle/crit-choice/types';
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
import {
    applyAbilitySummons,
    type SummonDeps,
} from '@/lib/utils/battle/summon/ability-summons';
import { advanceTurn, assertCanAct } from '@/lib/utils/battle/turn';
import { planHolds } from '@/lib/utils/battle/turn/victory';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { runOnUnseenTargets } from '@/lib/utils/battle/validation/unseen-targets';
import { type Rng, rngOf } from '@/lib/utils/common/rng';
import type { BattleParticipant } from '@/types/battle';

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

interface AttackRequest {
    ctx: BattleMutationContext;
    body: AttackBody;
    deps: AttackMutationDeps;
    serverRolls?: boolean;
    resume?: CritResume;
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
        const attack = (body: AttackBody) =>
            runAttack({
                ctx,
                body,
                deps,
                serverRolls: replay.serverRolls ?? options.serverRolls,
                resume,
            });

        // a resumed attack is stored as it was checked the first time
        return resume
            ? attack(currentAttackFields(sent))
            : runOnUnseenTargets(ctx, sent.attackerId, sent, attack);
    };
}

async function runAttack({
    ctx,
    body,
    deps,
    serverRolls,
    resume,
}: AttackRequest): Promise<MutationResult> {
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
        run: (dice) =>
            strike(
                {
                    ctx,
                    data,
                    participants,
                    hitSpells,
                    deps,
                    serverRolls,
                    endTurn,
                },
                dice
            ),
    });
}

interface Strike {
    ctx: BattleMutationContext;
    data: Parameters<typeof runAttackPhase>[0]['data'];
    participants: BattleParticipant[];
    hitSpells: Parameters<typeof runAttackPhase>[0]['hitSpells'];
    deps: AttackMutationDeps;
    serverRolls?: boolean;
    endTurn?: boolean;
}

async function strike(
    {
        ctx,
        data,
        participants,
        hitSpells,
        deps,
        serverRolls,
        endTurn,
    }: Strike,
    { rng, crit }: { rng: Rng; crit: CritPicker }
): Promise<MutationResult> {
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
}

export const attackMutation = createAttackMutation();
