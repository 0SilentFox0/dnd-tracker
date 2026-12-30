/** A move that takes the mover out of a foe's melee reach is that foe's opportunity */
import {
    awaitsOpportunity,
    raiseOpportunity,
    refundRequests,
} from './opportunity-event';

import { EffectMarker } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    isActive,
} from '@/lib/utils/abilities/engine/core/participants';
import type { FreeStrikeRequest } from '@/lib/utils/abilities/engine/core/types';
import { actionsOf } from '@/lib/utils/battle/actions/access';
import { type ActionFlow, put } from '@/lib/utils/battle/common/action-flow';
import { conditionSourceIds } from '@/lib/utils/battle/conditions/query';
import { economyOf } from '@/lib/utils/battle/economy/access';
import {
    cellsOf,
    footprint,
    footprintDistance,
    footprintSizeOf,
    gridOf,
    isOnMap,
} from '@/lib/utils/battle/grid';
import { baseMovement } from '@/lib/utils/battle/grid/movement/movement-budget';
import { cellsConnected } from '@/lib/utils/battle/grid/obstacles/edges';
import { namedStrike } from '@/lib/utils/battle/log/mechanic-lines';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { endOwnActionStates } from '@/lib/utils/battle/participant/own-action';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type {
    MoveHookInput,
    MoveHookResult,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { GridPoint } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

type Melee = ReturnType<
    NonNullable<ReturnType<typeof actionsOf>['meleeStrike']>
>;

interface Walk {
    input: MoveHookInput;
    flow: ActionFlow;
    actions: BattleAction[];
    messages: LogLine[];
    /** Read once per foe and again after its strike */
    melee: Map<string, Melee>;
}

function meleeOf(walk: Walk, foe: BattleParticipant): Melee {
    const id = foe.basicInfo.id;

    if (!walk.melee.has(id))
        walk.melee.set(
            id,
            actionsOf(walk.input.rules).meleeStrike?.(foe) ?? null
        );

    return walk.melee.get(id) ?? null;
}

const mayStrike = (
    { input }: Walk,
    foe: BattleParticipant,
    { usesReaction }: FreeStrikeRequest
): boolean => {
    const rested = usesReaction
        ? foe
        : economyOf(input.rules).restore(foe, ['reaction']);

    return (
        !hasEffectMarker(foe, EffectMarker.NO_FREE_ATTACKS) &&
        !conditionSourceIds(foe, 'charmed', input.participants).includes(
            input.mover.basicInfo.id
        ) &&
        !ruleSystemOf(input.rules).combat.reactions?.blocker(
            rested,
            input.rules
        )
    );
};

function strike(walk: Walk, foeId: string, request: FreeStrikeRequest): void {
    const { input, flow } = walk;

    const foe = findParticipant(flow.ps, foeId);

    const mover = findParticipant(flow.ps, input.mover.basicInfo.id);

    const weapon = foe && meleeOf(walk, foe);

    if (!foe || !mover || !weapon) return;

    put(
        flow,
        endOwnActionStates(
            request.usesReaction
                ? economyOf(input.rules).spend(
                      foe,
                      { kind: 'reaction' },
                      input.rules
                  )
                : foe
        )
    );

    walk.messages.push(
        textRef('battleActions.opportunity.attack', {
            attacker: foe.basicInfo.name,
            mover: mover.basicInfo.name,
        })
    );

    const { battleAction } = input.strike({
        flow,
        attackerId: foeId,
        targetId: mover.basicInfo.id,
        attack: weapon.attack,
        currentRound: input.round,
        battleId: input.battleId,
        rng: input.rng,
        label: 'opportunity',
    });

    walk.actions.push(
        namedStrike(battleAction, 'freeStruckBy', {
            rules: input.rules,
            owner: foe,
            ability: request.ability,
        })
    );
    walk.melee.delete(foeId);
}

/** The mover is still at `from` while the foe answers */
function answer(walk: Walk, foeId: string, from: GridPoint): void {
    const { input, flow } = walk;

    const mover = findParticipant(flow.ps, input.mover.basicInfo.id);

    if (!mover) return;

    put(flow, {
        ...mover,
        battleData: { ...mover.battleData, position: from },
    });

    const raised = raiseOpportunity(
        flow.ps,
        { on: 'leaveReach', ownerId: foeId, foeId: mover.basicInfo.id },
        {
            round: input.round,
            rng: input.rng,
            map: input.map,
            rules: input.rules,
        }
    );

    flow.ps = raised.participants;
    walk.messages.push(...raised.messages);

    const foe = findParticipant(flow.ps, foeId);

    const request = foe && raised.requests.find((r) => mayStrike(walk, foe, r));

    flow.ps = refundRequests(flow.ps, raised.requests, request);

    if (request) strike(walk, foeId, request);
}

/** The foes whose reach the mover can leave, as they stand when the move starts */
function watchers({ input, flow }: Walk, mover: BattleParticipant) {
    const grid = gridOf(input.map);

    return flow.ps
        .filter(
            (p) =>
                awaitsOpportunity(p, 'leaveReach') &&
                isHostile(input.map, mover, p) &&
                isOnMap(p) &&
                !input.inTow?.includes(p.basicInfo.id)
        )
        .map((p) => ({ id: p.basicInfo.id, cells: cellsOf(p, grid) }));
}

function leaves(
    walk: Walk,
    foe: { id: string; cells: GridPoint[] },
    step: { from: GridPoint[]; to: GridPoint[] }
): boolean {
    const { map } = walk.input;

    const current = findParticipant(walk.flow.ps, foe.id);

    if (!current || !isActive(current) || !isOnMap(current)) return false;

    const range = meleeOf(walk, current)?.reachCells;

    const grid = gridOf(map);

    return (
        range !== undefined &&
        footprintDistance(step.from, foe.cells, grid) <= range &&
        footprintDistance(step.to, foe.cells, grid) > range &&
        cellsConnected(map, 'sight', step.from, foe.cells)
    );
}

const result = (
    walk: Walk,
    stopAt: GridPoint | null,
    cost: number
): MoveHookResult => ({
    participants: walk.flow.ps,
    stopAt,
    cost,
    actions: walk.actions,
    messages: [...walk.messages, ...walk.flow.messages],
    sceneState: walk.flow.sceneState,
});

/** Null when nobody had an opportunity */
export function resolveLeaveReach(input: MoveHookInput): MoveHookResult | null {
    const { map, path, start, round, rng, rules } = input;

    const mover = findParticipant(input.participants, input.mover.basicInfo.id);

    if (!mover || hasEffectMarker(mover, EffectMarker.DISENGAGED)) return null;

    const walk: Walk = {
        input,
        flow: {
            ps: input.participants,
            messages: [],
            summons: [],
            ctx: { round, rng, map, rules },
            sceneState: input.sceneState,
        },
        actions: [],
        messages: [],
        melee: new Map(),
    };

    const foes = watchers(walk, mover);

    if (foes.length === 0) return null;

    const grid = gridOf(map);

    const size = footprintSizeOf(mover, grid);

    let fromCells = footprint(start, size, grid);

    let raised = false;

    const couldMove = baseMovement(mover, rules) > 0;

    for (let i = 0; i < path.length; i++) {
        const from = i === 0 ? start : path[i - 1];

        const step = { from: fromCells, to: footprint(path[i], size, grid) };

        for (const foe of foes) {
            if (!leaves(walk, foe, step)) continue;

            raised = true;
            answer(walk, foe.id, from);

            const after = findParticipant(walk.flow.ps, mover.basicInfo.id);

            // fallen, or held where it stands by what the foe did
            if (
                !after ||
                !isActive(after) ||
                (couldMove && baseMovement(after, rules) === 0)
            )
                return result(
                    walk,
                    from,
                    Math.hypot(from.x - start.x, from.y - start.y)
                );
        }

        fromCells = step.to;
    }

    return raised ? result(walk, null, path.length) : null;
}
