import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { cellKey, gridOf } from '@/lib/utils/battle/grid/geometry';
import {
    type CellMark,
    moveReach,
    moveZoneMarks,
    targetMarks,
} from '@/lib/utils/battle/grid/map/view';
import { cellsOf, isOnMap } from '@/lib/utils/battle/grid/occupancy';
import { aimView } from '@/lib/utils/battle/interaction/aim-view';
import type {
    MapPick,
    MapSceneActor,
    MapSceneInput,
    MoveZone,
    MoveZoneInput,
    SceneState,
} from '@/lib/utils/battle/interaction/types';
import { modeMoveZone } from '@/lib/utils/battle/modes/engine';
import { isUnseenInvisible } from '@/lib/utils/battle/vision/invisible';
import { lightHiddenIds } from '@/lib/utils/battle/vision/light-hidden';
import type { BattleParticipant } from '@/types/battle';
import type { GridKind } from '@/types/battle/grid';

type SceneViewer = Pick<MapSceneActor, 'isDM' | 'viewer'>;

function openMoveZone({
    map,
    seen,
    mover,
    dmUserId,
    rules,
}: MoveZoneInput): MoveZone {
    const { steps, search } = moveReach(map, seen, mover, {
        dmUserId,
        rules,
    });

    return {
        steps,
        search,
        marks: moveZoneMarks(map, seen, mover, {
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
    { isDM, viewer }: SceneViewer,
    participants: BattleParticipant[] = [p]
) =>
    isDM ||
    p.basicInfo.controlledBy === viewer.userId ||
    !isUnseenInvisible(p, participants);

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

/** Whose place the marks may show: the rest are neither seen by a creature of the viewer nor drawn. */
export function visibleToViewer({
    map,
    participants,
    actor,
    modeView,
    rules,
}: Pick<MapSceneInput, 'map' | 'participants' | 'modeView' | 'rules'> & {
    actor: SceneViewer;
}): BattleParticipant[] {
    const inDark = lightHiddenIds(
        map,
        participants,
        actor.isDM
            ? null
            : {
                  userIds: [actor.viewer.userId],
                  shareAllies: false,
                  dmUserIds: actor.viewer.dmUserIds ?? null,
              },
        cellFeetOf(rules)
    );

    return participants.filter(
        (p) =>
            (!modeView || modeView.visibleIds.has(p.basicInfo.id)) &&
            !inDark.has(p.basicInfo.id) &&
            canSee(p, actor, participants)
    );
}

export function buildMarks(
    state: Pick<
        SceneState,
        | 'map'
        | 'rules'
        | 'participants'
        | 'seen'
        | 'actor'
        | 'placing'
        | 'tool'
        | 'aim'
        | 'pick'
        | 'canAttack'
        | 'attacks'
    >,
    aimed: ReturnType<typeof aimView>,
    modeView: MapSceneInput['modeView']
): {
    marks: Map<string, CellMark | number>;
    steps: SceneState['steps'];
    search: SceneState['search'];
} {
    const { map, rules, participants, seen, actor, aim, pick } = state;

    const { current, viewer, canAct, isDM } = actor;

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
        for (const [key, mark] of pickMarks(seen, pick, gridOf(map)))
            marks.set(key, mark);

    return {
        marks,
        steps: zone?.steps ?? null,
        search: zone?.search ?? null,
    };
}
