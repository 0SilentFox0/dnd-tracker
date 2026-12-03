import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { hasCondition } from '@/lib/utils/battle/conditions/query';
import { cellKey, gridOf } from '@/lib/utils/battle/grid/geometry';
import {
    type CellMark,
    moveReach,
    moveZoneMarks,
    targetMarks,
} from '@/lib/utils/battle/grid/map-view';
import { cellsOf, isOnMap } from '@/lib/utils/battle/grid/occupancy';
import { aimView } from '@/lib/utils/battle/interaction/aim-view';
import type {
    MapAim,
    MapPick,
    MapSceneActor,
    MapSceneInput,
    MoveZone,
    MoveZoneInput,
    SceneState,
} from '@/lib/utils/battle/interaction/types';
import { modeMoveZone } from '@/lib/utils/battle/modes/engine';
import type { ModeView } from '@/lib/utils/battle/modes/types';
import { isRevealed } from '@/lib/utils/battle/vision/sight';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridKind } from '@/types/battle-grid';

function openMoveZone({
    map,
    participants,
    mover,
    dmUserId,
    rules,
}: MoveZoneInput): MoveZone {
    const { steps, search } = moveReach(map, participants, mover, {
        dmUserId,
        rules,
    });

    return {
        steps,
        search,
        marks: moveZoneMarks(map, participants, mover, {
            dmUserId,
            rules,
            steps,
        }),
    };
}

export const moveZone = (input: MoveZoneInput): MoveZone =>
    modeMoveZone(input.map, input) ?? openMoveZone(input);

export const canSee = (
    p: BattleParticipant,
    { isDM, viewer }: MapSceneActor,
    participants: BattleParticipant[] = [p]
) =>
    !hasCondition(p, 'invisible') ||
    isDM ||
    p.basicInfo.controlledBy === viewer.userId ||
    isRevealed(participants, p);

export function resolveMode(
    input: MapSceneInput,
    participants: BattleParticipant[]
): Pick<
    SceneState,
    'placing' | 'placingId' | 'tool' | 'aim' | 'aimCaster' | 'pick'
> {
    const { mode, actor } = input;

    const placing = mode.placing && actor.isDM;

    const tool = Boolean(mode.toolActive) && actor.isDM;

    const aimCaster =
        mode.aim && !placing && !tool
            ? findParticipant(participants, mode.aim.casterId)
            : undefined;

    const aim = aimCaster && isOnMap(aimCaster) ? mode.aim : null;

    return {
        placing,
        placingId: mode.placingId,
        tool,
        aim: aim ?? null,
        aimCaster,
        pick: mode.pick && !placing && !tool && !aim ? mode.pick : null,
    };
}

export function pickMarks(
    participants: BattleParticipant[],
    pick: MapPick,
    grid: GridKind
): Map<string, CellMark> {
    const marks = new Map<string, CellMark>();

    for (const { id, reachable } of pick.targets) {
        const target = findParticipant(participants, id);

        if (!target || !isOnMap(target)) continue;

        const mark: CellMark = !reachable
            ? 'invalid-target'
            : pick.selectedIds.includes(id)
              ? 'picked'
              : 'pick';

        for (const c of cellsOf(target, grid)) marks.set(cellKey(c), mark);
    }

    return marks;
}

export function visibleToViewer({
    participants,
    actor,
    modeView,
}: Pick<MapSceneInput, 'actor' | 'modeView'> & {
    participants: BattleParticipant[];
}): BattleParticipant[] {
    return (
        modeView
            ? participants.filter((p) =>
                  modeView.visibleIds.has(p.basicInfo.id)
              )
            : participants
    ).filter((p) => canSee(p, actor, participants));
}

export function buildMarks(
    state: Pick<
        SceneState,
        | 'map'
        | 'rules'
        | 'participants'
        | 'actor'
        | 'placing'
        | 'tool'
        | 'aim'
        | 'pick'
        | 'canAttack'
        | 'attacks'
    >,
    aimed: ReturnType<typeof aimView>,
    modeView: ModeView | null | undefined
): {
    marks: Map<string, CellMark | number>;
    steps: SceneState['steps'];
    search: SceneState['search'];
} {
    const { map, rules, participants, actor, aim, pick } = state;

    const { current, viewer, canAct, isDM } = actor;

    const seen = visibleToViewer({ participants, actor, modeView });

    const marks = new Map<string, CellMark | number>();

    if (aimed) for (const [key, mark] of aimed.marks) marks.set(key, mark);

    const canMove =
        !aim &&
        !pick &&
        !state.placing &&
        !state.tool &&
        canAct &&
        current?.battleData.position;

    const zone =
        canMove && current
            ? moveZone({
                  map,
                  participants,
                  seen,
                  mover: current,
                  view: modeView,
                  dmUserId: isDM ? viewer.userId : null,
                  rules,
              })
            : null;

    if (zone && current) {
        for (const [key, mark] of zone.marks) marks.set(key, mark);

        if (state.canAttack)
            for (const [key, mark] of targetMarks(
                map,
                seen,
                current,
                state.attacks ?? [],
                rules
            ))
                marks.set(key, mark);
    }

    if (pick)
        for (const [key, mark] of pickMarks(participants, pick, gridOf(map)))
            marks.set(key, mark);

    return {
        marks,
        steps: zone?.steps ?? null,
        search: zone?.search ?? null,
    };
}
