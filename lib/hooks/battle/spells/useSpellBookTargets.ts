'use client';

import type { Dispatch } from 'react';

import {
    useBattleSceneData,
    useBattleSceneIntents,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useSeenParticipants } from '@/lib/hooks/battle/scene/useSeenParticipants';
import { useSpellMapTargeting } from '@/lib/hooks/battle/spells/useSpellMapTargeting';
import { useSpellTargetReach } from '@/lib/hooks/battle/spells/useSpellTargetReach';
import { isAirborne } from '@/lib/utils/abilities/engine/core/participants';
import {
    spellAimTargets,
    type SpellFlowAction,
    type SpellFlowState,
    withAllTargets,
    withChainTargets,
    withLiveAimTargets,
} from '@/lib/utils/battle/flows';
import { isOnMap, sightedTargets } from '@/lib/utils/battle/grid';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { canInteract } from '@/lib/utils/battle/participant/presence/off-map';
import {
    skillAllTargets,
    spellChain,
} from '@/lib/utils/battle/spell/spell-targeting';
import type { BattleScene } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

function wholeSide(
    pick: SpellFlowState['pick'],
    { initiativeOrder: order, map = null, rules }: BattleScene,
    caster: BattleParticipant
): string[] {
    if (
        pick?.targetMode !== 'all' ||
        (pick.targetSide !== 'ally' && pick.targetSide !== 'enemy')
    )
        return [];

    return sightedTargets(
        map,
        order,
        caster,
        skillAllTargets(order, caster, pick.targetSide, map, pick.heals),
        cellFeetOf(rules)
    );
}

export function useSpellBookTargets(
    caster: BattleParticipant | null,
    flow: SpellFlowState,
    dispatch: Dispatch<SpellFlowAction>
) {
    const scene = useBattleSceneData();

    const { intents } = useBattleSceneIntents();

    const order = scene.battle.initiativeOrder;

    const map = scene.battle.map ?? null;

    const seen = useSeenParticipants();

    const reach = useSpellTargetReach(caster, flow.pick);

    const { targets, filteredOut, inRange } = reach;

    const aimPick =
        flow.pick?.targetMode === 'template' ? flow.pick : undefined;

    const touchedAt = (cell: GridPoint | null | undefined) => {
        const aim =
            aimPick?.template?.shape === 'emanation'
                ? caster?.battleData.position
                : cell;

        return map && caster && aimPick && aim
            ? spellAimTargets(
                  {
                      map,
                      participants: order,
                      caster,
                      rules: scene.battle.rules,
                  },
                  aimPick,
                  aim
              )
            : [];
    };

    const onMap = !!map && !!caster && isOnMap(caster);

    // fallen units leave the map: resurrection picks its target from the dialog list
    const mapTargeting =
        flow.step === 'targets' && onMap && flow.pick?.targetSide !== 'dead';

    // no token to click: offered by name, as a weapon attack does; a push needs the place it starts from
    const unplaced =
        mapTargeting && caster && !aimPick && !flow.pick?.destination
            ? targets.filter(
                  (t) =>
                      !(isOnMap(t) && seen(t)) &&
                      !t.battleData.reserved &&
                      !isAirborne(t) &&
                      canInteract(caster, t) &&
                      inRange(t)
              )
            : [];

    const mapCandidates = targets.filter(
        (t) => isOnMap(t) || unplaced.includes(t)
    );

    const hover = useSpellMapTargeting(flow, dispatch, {
        caster,
        order,
        map,
        rules: scene.battle.rules,
        active: mapTargeting,
        candidates: mapCandidates,
        inRange,
        filteredOut,
        setMapAim: intents.setMapAim,
        setMapPick: intents.setMapPick,
    });

    const aimPreviewAt = (cell: GridPoint) => ({
        targets: touchedAt(cell)
            .filter(seen)
            .map((p) => ({
                participant: p,
                ally: !!caster && !isHostile(map, caster, p),
            })),
    });

    const chainFirst = flow.pick?.chain
        ? order.find((p) => p.basicInfo.id === flow.targetIds[0])
        : undefined;

    const chain =
        caster && chainFirst && flow.pick?.chain
            ? spellChain(
                  { participants: order, caster },
                  flow.pick.chain,
                  chainFirst,
                  map
              )
            : [];

    // measured from the point, not the id at click time: moving before the cast changes who is hit
    const state = withAllTargets(
        withChainTargets(
            withLiveAimTargets(
                flow,
                touchedAt(flow.aim).map((p) => p.basicInfo.id)
            ),
            chain.map((p) => p.basicInfo.id)
        ),
        caster ? wholeSide(flow.pick, scene.battle, caster) : []
    );

    return {
        state,
        onMap,
        view: {
            ...reach,
            unplaced,
            /** An area or a chain must not tell who stands unseen in its way; whom the caster chose by name stays. */
            namedTargets: targets.filter(
                (p) =>
                    seen(p) ||
                    (!aimPick && flow.targetIds.includes(p.basicInfo.id))
            ),
            hover,
            aimPreviewAt,
            mapTargeting,
            chain: chain.filter(seen),
        },
    };
}
