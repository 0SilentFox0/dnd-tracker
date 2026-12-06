import type { z } from 'zod';

import { mazeMove } from './maze-move';
import { resolveMover } from './resolve-mover';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { moveSchema } from '@/lib/schemas/battles';
import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { resolveDowned } from '@/lib/utils/abilities/engine/core/run-abilities';
import { actionsOf } from '@/lib/utils/battle/actions/access';
import { moveWithReactions } from '@/lib/utils/battle/actions/dispatch';
import {
    emitAndSettle,
    movedEvent,
} from '@/lib/utils/battle/common/emit-events';
import {
    canStand,
    cellKey,
    checkReturnToStart,
    directionalMoveBlock,
    hazardHit,
    hazardLabel,
    hazardOnMove,
    type MoveBlock,
    moveBudget,
    pathFrom,
    placeParticipants,
    searchPaths,
} from '@/lib/utils/battle/grid';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { lineText, logFields } from '@/lib/utils/battle/log/lines';
import { activeMapMode, type MapModeKey } from '@/lib/utils/battle/modes';
import { isOffMap, offMapOf } from '@/lib/utils/battle/participant/off-map';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { sceneStatePatch } from '@/lib/utils/battle/scene-state';
import { hasAnchors } from '@/lib/utils/battle/spell/anchored-zone';
import { barrierCrossingTest } from '@/lib/utils/battle/spell/zone-barrier';
import { zoneMove } from '@/lib/utils/battle/spell/zone-triggers';
import {
    BattleRuleError,
    type NewBattleEvent,
    systemEvent,
} from '@/lib/utils/battle/store';
import { ruleErrorOf } from '@/lib/utils/battle/store/errors';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { assertCanAct } from '@/lib/utils/battle/turn';
import { runTurnHooks } from '@/lib/utils/battle/turn/hooks';
import { rngOf } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    TerrainCell,
} from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

export type MoveBody = z.infer<typeof moveSchema>;

type ModeMove = (
    ctx: BattleMutationContext,
    data: MoveBody,
    map: BattleMapConfig
) => MutationResult;

const MOVE_BLOCK_ERRORS: Record<MoveBlock, string> = {
    frightened: API_ERRORS.BATTLE_FRIGHTENED_NO_APPROACH,
    forcedApproach: API_ERRORS.BATTLE_FORCED_APPROACH,
    forcedFlee: API_ERRORS.BATTLE_FORCED_FLEE,
};

const MODE_MOVES: Partial<Record<MapModeKey, ModeMove>> = { maze: mazeMove };

function at(p: BattleParticipant, position: GridPoint, movementUsed?: number) {
    return {
        ...p,
        battleData: {
            ...p.battleData,
            position,
            ...(movementUsed !== undefined && { movementUsed }),
        },
    };
}

function placeMove(
    ctx: BattleMutationContext,
    data: MoveBody,
    map: BattleMapConfig,
    participants: BattleParticipant[],
    mover: BattleParticipant
): MutationResult {
    const actions = actionsOf(ctx.meta.rules);

    if (!canStand(map, participants, mover, data.to))
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_CELL_BLOCKED
        );

    const moved = at(mover, data.to, mover.battleData.movementUsed);

    const placed = replaceParticipant(participants, moved);

    const released = actions.releaseInvalidGrapples(placed, map);

    return finishMove(ctx, {
        participants: released.participants,
        moved,
        hazard: null,
        messages: released.messages,
        events: [],
        from: mover.battleData.position,
    });
}

function walkMove(
    ctx: BattleMutationContext,
    data: MoveBody,
    map: BattleMapConfig,
    participants: BattleParticipant[],
    mover: BattleParticipant
): MutationResult {
    const { rules } = ctx.meta;

    const actions = actionsOf(rules);

    assertCanAct(ctx, mover.basicInfo.id);

    if (isOffMap(mover) && offMapOf(mover)?.mode !== 'ethereal')
        throw new BattleRuleError('action_rejected', REJECT.moverOffMap);

    const budget = moveBudget(
        { map, dmUserId: ctx.isDM ? ctx.userId : null, rules },
        mover
    );

    const search = searchPaths(map, participants, mover, budget, { rules });

    const cost = search.cost.get(cellKey(data.to));

    if (cost === undefined)
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_UNREACHABLE
        );

    const block = directionalMoveBlock(
        map,
        participants,
        mover,
        data.to,
        cellFeetOf(rules)
    );

    if (block)
        throw new BattleRuleError('action_rejected', MOVE_BLOCK_ERRORS[block]);

    if (!actions.enabled(rules)) {
        const moved = at(
            mover,
            data.to,
            (mover.battleData.movementUsed ?? 0) + cost
        );

        const path = pathFrom(search, mover, data.to) ?? [];

        const ended = runTurnHooks(
            ruleSystemOf(rules).combat.turn?.onMoveEnd ?? [],
            {
                participants: replaceParticipant(participants, moved),
                round: ctx.scene.round,
                rng: rngOf(ctx),
                rules,
                map,
                mover: moved,
                start: mover.battleData.position ?? null,
                path,
                cost,
            }
        );

        const crossing = barrierCrossingTest({
            map,
            participants: ended.participants,
            mover: moved,
            start: mover.battleData.position ?? null,
            path,
            rules,
            rng: rngOf(ctx),
        });

        const landed =
            findParticipant(crossing.participants, moved.basicInfo.id) ?? moved;

        const reached =
            cellKey(landed.battleData.position ?? data.to) === cellKey(data.to);

        const hazard =
            reached && isActive(landed)
                ? hazardOnMove(map, participants, mover, data.to, cost, rules)
                : null;

        return finishMove(ctx, {
            participants: crossing.participants,
            moved: landed,
            hazard,
            messages: [...ended.messages, ...crossing.lines],
            events: [],
            from: mover.battleData.position,
            trail: { from: mover.battleData.position, path: reached ? path : [] },
        });
    }

    const out = moveWithReactions({
        map,
        participants,
        mover,
        to: data.to,
        path: pathFrom(search, mover, data.to),
        budget,
        cost,
        round: ctx.scene.round,
        battleId: ctx.scene.id,
        rules,
        rng: rngOf(ctx),
        sceneState: ctx.scene.sceneState,
    });

    const { destination, spent } = out;

    const hazard = isActive(out.moved)
        ? hazardOnMove(map, participants, mover, destination, spent, rules)
        : null;

    const full = pathFrom(search, mover, data.to) ?? [];

    const stopAt = full.findIndex(
        (c) => cellKey(c) === cellKey(destination)
    );

    return finishMove(ctx, {
        participants: out.participants,
        moved: out.moved,
        hazard,
        messages: out.messages,
        events: out.events,
        sceneState: out.sceneState,
        from: mover.battleData.position,
        trail: {
            from: mover.battleData.position,
            path: stopAt >= 0 ? full.slice(0, stopAt + 1) : full,
        },
    });
}

export function moveMutation(
    ctx: BattleMutationContext,
    data: MoveBody
): MutationResult {
    const map = ctx.meta.map;

    if (!map)
        throw new BattleRuleError('action_rejected', API_ERRORS.BATTLE_NO_MAP);

    const own = MODE_MOVES[activeMapMode(map).key as MapModeKey];

    if (own) return own(ctx, data, map);

    const { participants, mover, ownTurn } = resolveMover(
        ctx,
        data.participantId,
        (ps) => placeParticipants(map, ps)
    );

    if (data.returnToStart)
        return returnToStart(ctx, participants, mover, ownTurn);

    // DM placement (other turn or free): no budget and no path
    if (!ownTurn || (ctx.isDM && data.free === true))
        return placeMove(ctx, data, map, participants, mover);

    return walkMove(ctx, data, map, participants, mover);
}

interface MoveOutcome {
    participants: BattleParticipant[];
    moved: BattleParticipant;
    hazard: TerrainCell | null;
    messages: LogLine[];
    events: NewBattleEvent[];
    sceneState?: SystemSlot;
    /** Path walked freely from `from`; only then do spell zones trigger. */
    trail?: { from: GridPoint | undefined; path: GridPoint[] };
    /** Position before the move; a changed position fires `moved` */
    from: GridPoint | undefined;
}

function finishMove(
    ctx: BattleMutationContext,
    {
        participants,
        moved,
        hazard,
        messages,
        events: attackEvents,
        sceneState,
        trail,
        from,
    }: MoveOutcome
): MutationResult {
    const patch = sceneStatePatch(ctx.scene.sceneState, sceneState);

    const scene = Object.keys(patch).length > 0 ? { scene: patch } : {};

    const events = [
        ...(messages.length
            ? [systemEvent(ctx.scene.round, lineText(messages, '; '))]
            : []),
        ...attackEvents,
    ];

    const hit =
        hazard &&
        hazardHit(
            moved,
            hazard,
            ctx.scene.round,
            participants,
            rngOf(ctx),
            ctx.meta.rules
        );

    const hazardHitResult =
        hazard && hit
            ? resolveHazardHit(ctx, participants, moved, hazard, hit)
            : null;

    let resolved = {
        participants: hazardHitResult?.participants ?? participants,
        events: [...events, ...(hazardHitResult?.events ?? [])],
    };

    let after = findParticipant(resolved.participants, moved.basicInfo.id);

    if (
        after &&
        isActive(after) &&
        after.battleData.position &&
        (!from || cellKey(from) !== cellKey(after.battleData.position))
    ) {
        const fired = emitAndSettle(
            resolved.participants,
            movedEvent({
                actorId: after.basicInfo.id,
                targetId: after.basicInfo.id,
                forced: false,
            }),
            {
                round: ctx.scene.round,
                rng: rngOf(ctx),
                map: ctx.meta.map,
                rules: ctx.meta.rules,
            }
        );

        if (fired) {
            resolved = {
                participants: fired.participants,
                events: [
                    ...resolved.events,
                    ...(fired.messages.length
                        ? [
                              systemEvent(
                                  ctx.scene.round,
                                  lineText(fired.messages, '; ')
                              ),
                          ]
                        : []),
                ],
            };
            after = findParticipant(resolved.participants, moved.basicInfo.id);
        }
    }

    const map = ctx.meta.map;

    if (
        !trail?.from ||
        !map ||
        !(map.spellZones || hasAnchors(resolved.participants)) ||
        !after ||
        !isActive(after)
    )
        return { ...resolved, pending: ctx.pending, ...scene };

    const zones = zoneMove({
        map,
        participants: resolved.participants,
        moved: after,
        from: trail.from,
        path: trail.path,
        round: ctx.scene.round,
        rng: ctx.rng ?? Math.random,
        rules: ctx.meta.rules,
    });

    return {
        participants: zones.participants,
        events: [
            ...resolved.events,
            ...(zones.messages.length
                ? [systemEvent(ctx.scene.round, lineText(zones.messages, '; '))]
                : []),
        ],
        pending: ctx.pending,
        ...(zones.map
            ? { scene: { ...scene.scene, map: zones.map } }
            : scene),
    };
}

function returnToStart(
    ctx: BattleMutationContext,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    ownTurn: boolean
): MutationResult {
    const check = ownTurn
        ? checkReturnToStart(ctx.meta.map, participants, mover)
        : { ok: false as const, error: API_ERRORS.BATTLE_RETURN_OWN_TURN };

    if (!check.ok) throw ruleErrorOf('action_rejected', check.error);

    assertCanAct(ctx, mover.basicInfo.id);

    const moved = {
        ...mover,
        battleData: {
            ...mover.battleData,
            position: check.to,
            returnedThisTurn: true,
        },
    };

    const ended = runTurnHooks(
        ruleSystemOf(ctx.meta.rules).combat.turn?.onMoveEnd ?? [],
        {
            participants: replaceParticipant(participants, moved),
            round: ctx.scene.round,
            rng: rngOf(ctx),
            rules: ctx.meta.rules,
            map: ctx.meta.map,
            mover: moved,
            start: mover.battleData.position ?? null,
            path: [],
            cost: 0,
        }
    );

    return {
        participants: ended.participants,
        pending: ctx.pending,
        events: ended.messages.length
            ? [systemEvent(ctx.scene.round, lineText(ended.messages, '; '))]
            : [],
    };
}

function resolveHazardHit(
    ctx: BattleMutationContext,
    participants: BattleParticipant[],
    before: BattleParticipant,
    cell: TerrainCell,
    hit: NonNullable<ReturnType<typeof hazardHit>>
): Pick<MutationResult, 'participants' | 'events'> {
    const id = before.basicInfo.id;

    let next = replaceParticipant(hit.participants, hit.participant);

    const messages = [hit.message, ...hit.consequences];

    if (!isActive(hit.participant)) {
        const downed = resolveDowned(
            next,
            { victimId: id, actorId: null },
            { round: ctx.scene.round, rng: rngOf(ctx), rules: ctx.meta.rules }
        );

        next = downed.participants;
        messages.push(...downed.messages);
    }

    const hp = (findParticipant(next, id) ?? hit.participant).combatStats
        .currentHp;

    const oldHp = before.combatStats.currentHp;

    const moveText = logFields(lineText(messages, '; '));

    const event: NewBattleEvent = {
        type: 'ability',
        round: ctx.scene.round,
        actorId: id,
        targets: [],
        hpChanges: [
            {
                participantId: id,
                participantName: before.basicInfo.name,
                oldHp,
                newHp: hp,
                change: oldHp - hp,
            },
        ],
        resultText: moveText.resultText,
        details: {
            actorName: before.basicInfo.name,
            actorSide: before.basicInfo.side,
            ...(moveText.log && { log: moveText.log }),
            actionDetails: {
                hazard: {
                    label: hazardLabel(cell.label),
                    damageType: cell.damage?.type ?? '',
                    damage: hit.damage,
                },
                damageRolls: [
                    {
                        dice:
                            cell.damage?.dice ??
                            String(cell.damage?.amount ?? 0),
                        results: [],
                        total: hit.damage,
                        damageType: cell.damage?.type ?? '',
                    },
                ],
            },
        },
    };

    return { participants: next, events: [event] };
}
