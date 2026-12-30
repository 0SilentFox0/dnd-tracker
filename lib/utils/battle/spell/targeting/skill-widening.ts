import { DEFAULT_AREA_TARGETS } from '@/lib/constants/abilities';
import { SKILL_AREA_RADIUS_FEET } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import type { FlagEffect } from '@/lib/utils/abilities/schema';
import { templateArea } from '@/lib/utils/battle/grid/areas/template';
import { footprintDistance, gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellsOf, isOnMap } from '@/lib/utils/battle/grid/occupancy';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { canInteract } from '@/lib/utils/battle/participant/presence/off-map';
import { isReserved } from '@/lib/utils/battle/participant/presence/reserve';
import { casterPicksSlot } from '@/lib/utils/battle/spell/source/picks-slot';
import { inReachOf } from '@/lib/utils/battle/spell/targeting/healing';
import {
    type AimScene,
    fail,
    type SkillRadius,
    type SkillSpellTargeting,
    type SpellChain,
    type SpellMapContext,
    type SpellRef,
    type SpellTargetResolution,
    type SpellTemplate,
} from '@/lib/utils/battle/spell/targeting/types';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { cantripTier } from '@/lib/utils/spells/model/dice';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

type TargetingFlag = Extract<FlagEffect, { flag: 'spellTargeting' }>;

const fitsSpell = (f: TargetingFlag, spell: SpellRef) =>
    (f.maxLevel === undefined || spell.level <= f.maxLevel) &&
    (!f.spellIds || f.spellIds.includes(spell.id)) &&
    (!f.school || f.school === spell.groupId);

export function spellWideningOf(
    ps: BattleParticipant[],
    casterId: string,
    spell: SpellRef
): SkillSpellTargeting & { source?: LogLine } {
    const found = collectModifiers(ps, casterId, {
        flag: 'spellTargeting',
    }).entries.flatMap((e) =>
        e.flag?.flag === 'spellTargeting' && fitsSpell(e.flag, spell)
            ? [{ flag: e.flag, source: e.source ?? e.label }]
            : []
    );

    const all = found.find((f) => f.flag.mode === 'all');

    if (all) return { mode: 'all', maxTargets: Infinity, source: all.source };

    const areas = found.map((f) => ({
        maxTargets: f.flag.maxTargets ?? DEFAULT_AREA_TARGETS,
        source: f.source,
    }));

    if (areas.length === 0) return { mode: 'single', maxTargets: 1 };

    const best = areas.reduce((a, b) => (b.maxTargets > a.maxTargets ? b : a));

    return { mode: 'area', ...best };
}

export function spellTargetingFor(
    ps: BattleParticipant[],
    casterId: string,
    spell: SpellRef
): SkillSpellTargeting {
    const { mode, maxTargets } = spellWideningOf(ps, casterId, spell);

    return { mode, maxTargets };
}

export function skillAllTargets(
    ps: BattleParticipant[],
    caster: BattleParticipant,
    side: 'ally' | 'enemy',
    map?: BattleMapConfig | null,
    heals?: boolean
): string[] {
    const reached = inReachOf(caster, heals, map);

    return ps
        .filter(
            (p) =>
                reached(p) &&
                !isReserved(p) &&
                canInteract(caster, p) &&
                !isHostile(map, caster, p) === (side === 'ally')
        )
        .map((p) => p.basicInfo.id);
}

export const SKILL_AREA_TEMPLATE: SpellTemplate = {
    shape: 'circle',
    size: SKILL_AREA_RADIUS_FEET,
};

export function skillRadiusArea(
    { map, participants, caster, rules }: AimScene,
    radius: SkillRadius,
    aim: GridPoint,
    heals?: boolean
): { cells: string[]; targets: BattleParticipant[] } {
    const { cells, targets } = templateArea(
        map,
        participants,
        caster,
        SKILL_AREA_TEMPLATE,
        aim,
        rules,
        inReachOf(caster, heals, map)
    );

    const sided = targets.filter(
        (p) => !isHostile(map, caster, p) === (radius.side === 'ally')
    );

    return { cells, targets: sided.slice(0, radius.maxTargets) };
}

export function spellChain(
    { participants, caster }: Omit<AimScene, 'map' | 'rules'>,
    chain: SpellChain,
    first: BattleParticipant,
    map?: BattleMapConfig | null
): BattleParticipant[] {
    const pool = participants.filter(
        (p) =>
            p !== first &&
            isActive(p) &&
            isOnMap(p) &&
            !isHostile(map, caster, p) === (chain.side === 'ally')
    );

    const out = [first];

    const grid = gridOf(map);

    while (
        out.length < chain.maxTargets &&
        pool.length > 0 &&
        isOnMap(out[out.length - 1])
    ) {
        const from = cellsOf(out[out.length - 1], grid);

        const next = pool.reduce((best, p) =>
            footprintDistance(from, cellsOf(p, grid), grid) <
            footprintDistance(from, cellsOf(best, grid), grid)
                ? p
                : best
        );

        out.push(next);
        pool.splice(pool.indexOf(next), 1);
    }

    return out;
}

export function validateSpellTargetCount(
    targeting: SkillSpellTargeting,
    count: number
): boolean {
    return targeting.mode === 'all' || count <= targeting.maxTargets;
}

export const projectileCap = (
    caster: BattleParticipant,
    spell: SpellRef,
    base: number
): number => (spell.level === 0 ? cantripTier(caster.abilities.level) : base);

export function spreadProjectiles(
    distinct: string[],
    requested: string[],
    cap: number
): SpellTargetResolution {
    if (distinct.length > cap || requested.length > cap)
        return fail(textRef('battleActions.spell.target.tooMany'));

    const shots = requested.filter((id) => distinct.includes(id));

    for (let i = 0; shots.length < cap; i++)
        shots.push(distinct[i % distinct.length]);

    return { ok: true, targetIds: shots };
}

export const upcastExtra = (
    caster: BattleParticipant,
    spell: SpellRef,
    mapCtx: SpellMapContext
): number =>
    (mapCtx.castLevel !== undefined &&
    mapCtx.upcastTargets &&
    casterPicksSlot(caster, mapCtx.rules, spell)
        ? mapCtx.upcastTargets *
          ruleSystemOf(mapCtx.rules).magic.upcast.steps(
              spell.level,
              mapCtx.castLevel
          )
        : 0) + (mapCtx.extension?.extraTargets ?? 0);
