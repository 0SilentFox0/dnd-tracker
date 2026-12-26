import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    aimInRange,
    feetToCells,
    templateAimAllowed,
    templateArea,
    templateCentre,
} from '@/lib/utils/battle/grid/areas/template';
import {
    footprintDistance,
    gridOf,
    inBounds,
} from '@/lib/utils/battle/grid/geometry';
import { cellsOf } from '@/lib/utils/battle/grid/occupancy';
import { wallsAllowAim } from '@/lib/utils/battle/grid/reach/sight';
import { modeAimHiddenText } from '@/lib/utils/battle/modes/engine';
import { matchesTargetFilter } from '@/lib/utils/battle/spell/target-filter';
import { inReachOf } from '@/lib/utils/battle/spell/targeting/healing';
import { skillRadiusArea } from '@/lib/utils/battle/spell/targeting/skill-widening';
import {
    type AimScene,
    fail,
    type SkillRadius,
    type SpellTargetResolution,
} from '@/lib/utils/battle/spell/targeting/types';
import { REJECT } from '@/lib/utils/battle/store/reject';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { CastTargeting as SpellTargetingDef } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridKind, GridPoint } from '@/types/battle/grid';

export type TemplateTargeting = Extract<
    SpellTargetingDef,
    { kind: 'template' }
>;

export interface FilterLevel {
    spellLevel: number;
    castLevel?: number;
}

export interface TemplateAim {
    ps: BattleParticipant[];
    caster: BattleParticipant;
    map: BattleMapConfig;
    aim: GridPoint | undefined;
    level: FilterLevel;
    rules: Ruleset;
    heals?: boolean;
}

export function resolveTemplate(
    targeting: TemplateTargeting,
    { ps, caster, map, aim, level, rules, heals }: TemplateAim
): SpellTargetResolution {
    const passing = (targets: BattleParticipant[]) =>
        targets
            .filter((p) =>
                matchesTargetFilter(p, targeting.filter, level, rules, {
                    caster,
                    map,
                })
            )
            .map((p) => p.basicInfo.id);

    const grid = gridOf(map);

    const reached = inReachOf(caster, heals, map);

    if (targeting.shape === 'emanation') {
        const centre = cellsOf(caster, grid)[0];

        const { cells, targets } = templateArea(
            map,
            ps,
            caster,
            targeting,
            centre,
            rules,
            reached
        );

        return { ok: true, targetIds: passing(targets), cells, centre };
    }

    if (!aim) return fail(textRef('battleActions.spell.target.pickPoint'));

    if (!inBounds(map, aim))
        return fail(textRef('battleActions.spell.target.pointOutOfMap'));

    if (
        !templateAimAllowed(
            cellsOf(caster, grid),
            targeting,
            aim,
            targeting.range,
            rules,
            grid
        )
    )
        return fail(textRef('battleActions.spell.target.pointOutOfRange'));

    const hidden = modeAimHiddenText(map, caster, aim);

    if (hidden) return fail(hidden);

    if (!wallsAllowAim(map, caster, aim))
        return fail(textRef(REJECT.targetUnreachable));

    const { cells, targets } = templateArea(
        map,
        ps,
        caster,
        targeting,
        aim,
        rules,
        reached
    );

    if (cells.length === 0)
        return fail(textRef('battleActions.spell.target.pickDirection'));

    return {
        ok: true,
        targetIds: passing(targets),
        cells,
        centre: templateCentre(targeting, aim, cells, grid),
    };
}

export function resolveSkillRadius(
    scene: AimScene,
    radius: SkillRadius,
    aim: { cell?: GridPoint; range?: number; heals?: boolean }
): SpellTargetResolution {
    const grid = gridOf(scene.map);

    if (!aim.cell) return fail(textRef('battleActions.spell.target.pickPoint'));

    if (!inBounds(scene.map, aim.cell))
        return fail(textRef('battleActions.spell.target.pointOutOfMap'));

    if (
        !aimInRange(
            cellsOf(scene.caster, grid),
            aim.cell,
            aim.range,
            scene.rules,
            grid
        )
    )
        return fail(textRef('battleActions.spell.target.pointOutOfRange'));

    const hidden = modeAimHiddenText(scene.map, scene.caster, aim.cell);

    if (hidden) return fail(hidden);

    if (!wallsAllowAim(scene.map, scene.caster, aim.cell))
        return fail(textRef(REJECT.targetUnreachable));

    const { cells, targets } = skillRadiusArea(
        scene,
        radius,
        aim.cell,
        aim.heals
    );

    return {
        ok: true,
        targetIds: targets.map((p) => p.basicInfo.id),
        cells,
        centre: aim.cell,
    };
}

export function outOfRange(
    caster: BattleParticipant,
    picked: BattleParticipant[],
    range: number | undefined,
    rules: Ruleset,
    grid: GridKind
): boolean {
    if (range === undefined) return false;

    const max = feetToCells(range, rules);

    return picked.some(
        (p) =>
            p.battleData.position !== undefined &&
            footprintDistance(cellsOf(caster, grid), cellsOf(p, grid), grid) >
                max
    );
}
