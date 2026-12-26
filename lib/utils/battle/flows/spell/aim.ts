import type { SpellFlowState, SpellPick } from './flow-types';

import { isDying } from '@/lib/utils/battle/death-saves';
import {
    feetToCells,
    templateArea,
} from '@/lib/utils/battle/grid/areas/template';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import {
    isMeasurable,
    participantDistance,
} from '@/lib/utils/battle/grid/occupancy';
import { wallsAllowSight } from '@/lib/utils/battle/grid/reach/sight';
import {
    isHostile,
    modeTargetHiddenText,
} from '@/lib/utils/battle/modes/engine';
import { isUp } from '@/lib/utils/battle/participant/state';
import {
    type AimScene,
    skillRadiusArea,
} from '@/lib/utils/battle/spell/spell-targeting';
import { matchesTargetFilter } from '@/lib/utils/battle/spell/target-filter';
import { inReachOf } from '@/lib/utils/battle/spell/targeting/healing';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

export function spellAimTargets(
    scene: AimScene,
    pick: SpellPick,
    aim: GridPoint
): BattleParticipant[] {
    if (pick.skillRadius)
        return skillRadiusArea(scene, pick.skillRadius, aim, pick.heals)
            .targets;

    const targets = pick.template
        ? templateArea(
              scene.map,
              scene.participants,
              scene.caster,
              pick.template,
              aim,
              scene.rules,
              inReachOf(scene.caster, pick.heals, scene.map)
          ).targets
        : [];

    return targets.filter((p) =>
        matchesTargetFilter(
            p,
            pick.filter,
            { spellLevel: pick.level, castLevel: pick.castLevel },
            scene.rules,
            { caster: scene.caster, map: scene.map }
        )
    );
}

export function spellTargetCandidates(
    order: BattleParticipant[],
    caster: BattleParticipant | null,
    side: SpellPick['targetSide'],
    map?: BattleMapConfig | null
): BattleParticipant[] {
    return order.filter((p) => {
        if (!side || !caster) return isUp(p);

        const mine = !isHostile(map, caster, p);

        return side === 'dead'
            ? mine && !isUp(p)
            : (isUp(p) || (side === 'ally' && isDying(p))) &&
                  (side === 'ally' ? mine : !mine);
    });
}

export function spellTargetInRange(
    map: BattleMapConfig | null,
    caster: BattleParticipant | null,
    target: BattleParticipant,
    range: number | undefined,
    rules: Ruleset,
    participants?: BattleParticipant[]
): boolean {
    if (
        !map ||
        !caster ||
        !isMeasurable(caster) ||
        target.battleData.position === undefined
    )
        return true;

    const grid = gridOf(map);

    const inRange =
        range === undefined ||
        participantDistance(caster, target, grid) <= feetToCells(range, rules);

    return (
        inRange &&
        !modeTargetHiddenText(
            map,
            caster,
            [target],
            cellFeetOf(rules),
            participants
        ) &&
        wallsAllowSight(map, caster, target, cellFeetOf(rules))
    );
}

export function spellSaveTargets(
    targets: BattleParticipant[],
    s: SpellFlowState,
    viewer: { isDM: boolean; userId: string | null }
): BattleParticipant[] {
    if (!s.pick?.needsSaves) return [];

    return targets.filter(
        (t) =>
            s.targetIds.includes(t.basicInfo.id) &&
            (viewer.isDM || t.basicInfo.controlledBy === viewer.userId)
    );
}
