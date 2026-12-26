'use client';

import { useMemo } from 'react';

import {
    type BattleMapPlaygroundMode,
    DEMO_RANGE,
    DEMO_TEMPLATE,
} from '@/lib/hooks/battle/dev/playground-demo';
import { PREVIEW_RULES } from '@/lib/utils/battle/fx/preview/rules';
import {
    moveMarks,
    moveZoneMarks,
    targetMarks,
} from '@/lib/utils/battle/grid';
import {
    aimView,
    deriveTrajectory,
    type MapAim,
} from '@/lib/utils/battle/interaction';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    BattleMapView,
    GridPoint,
} from '@/types/battle/grid';

interface Params {
    map: BattleMapConfig;
    participants: BattleParticipant[];
    active: BattleParticipant;
    activeId: string;
    mode: BattleMapPlaygroundMode;
    hover: GridPoint | null;
    aim: GridPoint | null;
}

/** What the playground map shows for the picked mode, and the marks and costs a click is checked against. */
export function usePlaygroundView({
    map,
    participants,
    active,
    activeId,
    mode,
    hover,
    aim,
}: Params) {
    const attack = active.battleData.attacks[0];

    const mapAim = useMemo<MapAim>(
        () => ({
            template: DEMO_TEMPLATE,
            casterId: active.basicInfo.id,
            range: DEMO_RANGE,
            onAim: () => undefined,
        }),
        [active.basicInfo.id]
    );

    const aimAt = (cell: GridPoint | null) =>
        cell &&
        aimView({ map, participants, rules: PREVIEW_RULES }, mapAim, cell);

    const aimed = mode === 'template' ? aimAt(hover) || aimAt(aim) : null;

    const marks = useMemo(
        () =>
            mode === 'move'
                ? moveZoneMarks(map, participants, active, {
                      rules: PREVIEW_RULES,
                  })
                : mode === 'attack' && attack
                  ? targetMarks(
                        map,
                        participants,
                        active,
                        [attack],
                        PREVIEW_RULES
                    )
                  : new Map(),
        [mode, map, participants, active, attack]
    );

    const costs = useMemo(
        () => moveMarks(map, participants, active, { rules: PREVIEW_RULES }),
        [map, participants, active]
    );

    const trajectory =
        mode === 'attack'
            ? deriveTrajectory(
                  {
                      map,
                      participants,
                      marks,
                      current: active,
                      rules: PREVIEW_RULES,
                  },
                  hover
              )
            : null;

    const hud = useMemo(
        () =>
            new Map(participants.map((p) => [p.basicInfo.id, { exact: true }])),
        [participants]
    );

    const view: BattleMapView = {
        selectedId: activeId,
        currentId: activeId,
        marks: aimed?.marks ?? marks,
        aim: aimed?.aim ?? null,
        trajectory,
        hud,
    };

    return { view, marks, costs, mapAim };
}
