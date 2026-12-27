import { isCenteredTemplate } from '@/lib/utils/battle/grid/areas/template';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import type { GridWindow } from '@/lib/utils/battle/grid/grid-window';
import { rangeWindow } from '@/lib/utils/battle/grid/map/scene';
import { cellsOf } from '@/lib/utils/battle/grid/occupancy';
import { aimView } from '@/lib/utils/battle/interaction/aim-view';
import { canStartAttack } from '@/lib/utils/battle/interaction/can-start-attack';
import {
    cellClickOf,
    tokenClickOf,
} from '@/lib/utils/battle/interaction/clicks';
import {
    buildMarks,
    canSee,
    resolveMode,
    visibleToViewer,
} from '@/lib/utils/battle/interaction/scene-marks';
import type {
    MapScene,
    MapSceneInput,
    SceneState,
} from '@/lib/utils/battle/interaction/types';
import { canSeeExactStats } from '@/lib/utils/battle/view/redaction/visibility';
import type { BattleMapView } from '@/types/battle/grid';
export function deriveMapScene(input: MapSceneInput): MapScene {
    const { map, rules, selectedId, actor, modeView } = input;

    const { current, viewer } = actor;

    const participants = input.participants.filter(
        (p) => !p.battleData.reserved
    );

    const modeState = resolveMode(input, participants);

    const { aim, aimCaster, placing } = modeState;

    const range: GridWindow | null =
        aim &&
        aimCaster &&
        aim.range !== undefined &&
        isCenteredTemplate(aim.template)
            ? rangeWindow(
                  map,
                  cellsOf(aimCaster, gridOf(map)),
                  aim.range,
                  rules
              )
            : null;

    const aimed = aim?.aim
        ? aimView({ map, participants, rules }, aim, aim.aim)
        : null;

    const base = {
        map,
        rules,
        participants,
        seen: visibleToViewer({
            map,
            participants,
            actor,
            modeView,
            rules,
        }),
        actor,
        ...modeState,
        canAttack: actor.attackReady && canStartAttack(current, rules),
        attacks: current?.battleData.attacks ?? [],
    };

    const { marks, steps, search } = buildMarks(base, aimed, modeView);

    const state: SceneState = { ...base, marks, steps, search };

    const hud: NonNullable<BattleMapView['hud']> = new Map(
        participants.map((p) => [
            p.basicInfo.id,
            { exact: canSeeExactStats(p, viewer) },
        ])
    );

    return {
        participants: participants.filter((p) =>
            canSee(p, actor, participants)
        ),
        seen: base.seen,
        view: {
            selectedId: placing ? modeState.placingId : selectedId,
            currentId: current?.basicInfo.id ?? null,
            marks,
            range,
            ...(range &&
                aimCaster && { rangeCasterId: aimCaster.basicInfo.id }),
            reach:
                steps && search && current
                    ? { search, steps, moverId: current.basicInfo.id }
                    : null,
            trajectory: null,
            hud,
            ...(aimed && { aim: aimed.aim, pulseFrom: aimed.pulseFrom }),
        },
        aiming: !!aim,
        cellClick: (p) => cellClickOf(state, p),
        tokenClick: (id) => tokenClickOf(state, id),
    };
}
